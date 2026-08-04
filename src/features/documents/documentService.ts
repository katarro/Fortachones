import { Platform } from 'react-native'
import * as FileSystem from 'expo-file-system/legacy'
import {
  insforge,
  BUCKET_DOCUMENTOS,
  construirRutaStorage,
} from '../../lib/insforge'
import { LISTA_CATEGORIAS } from '../../lib/constants'
import type {
  RespuestaApi,
  CategoriaDocumento,
  Documento,
  EstadoDocumento,
} from '../../types'

const BASE_URL = process.env.EXPO_PUBLIC_INSFORGE_URL ?? ''
const ANON_KEY = process.env.EXPO_PUBLIC_INSFORGE_ANON_KEY ?? ''

// Genera una URL firmada (1h) a partir de una ruta de storage o de una URL
// completa antigua (formato: BASE_URL/api/storage/buckets/BUCKET/objects/PATH).
async function generarUrlFirmada(rutaOUrl: string): Promise<string> {
  const prefijo = `${BASE_URL}/api/storage/buckets/${BUCKET_DOCUMENTOS}/objects/`
  const ruta = rutaOUrl.startsWith(prefijo)
    ? rutaOUrl.slice(prefijo.length)
    : rutaOUrl.startsWith('http')
    ? rutaOUrl  // URL desconocida: devolver tal cual
    : rutaOUrl  // ya es una ruta limpia

  if (rutaOUrl.startsWith('http') && !rutaOUrl.startsWith(prefijo)) return rutaOUrl

  const { data } = await insforge.storage.from(BUCKET_DOCUMENTOS).createSignedUrl(ruta, 3600)
  return data?.signedUrl ?? rutaOUrl
}

async function subirArchivoStorage(params: {
  uri: string
  ruta: string
  mimeType: string
  extension: string
}): Promise<{ path: string } | { error: string }> {
  const { uri, ruta, mimeType, extension } = params

  if (Platform.OS === 'web') {
    const response = await fetch(uri)
    const blob = await response.blob()
    const { data, error } = await insforge.storage.from(BUCKET_DOCUMENTOS).upload(ruta, blob)
    if (error || !data) return { error: error?.message ?? 'Error al subir archivo' }
    return { path: ruta }
  }

  const authHeaders = insforge.getHttpClient().getHeaders()
  if (!authHeaders['Authorization']) return { error: 'Sesión no encontrada' }

  let fileSize = 0
  try {
    const info = await FileSystem.getInfoAsync(uri, { size: true })
    if (info.exists && 'size' in info) fileSize = (info as any).size ?? 0
  } catch { /* no crítico */ }

  const strategyRes = await fetch(
    `${BASE_URL}/api/storage/buckets/${BUCKET_DOCUMENTOS}/upload-strategy`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ filename: ruta, contentType: mimeType, size: fileSize }),
    }
  )
  if (!strategyRes.ok) return { error: 'Error al obtener estrategia de subida' }
  const strategy = await strategyRes.json()

  const formData = new FormData()
  if (strategy.fields) {
    for (const [k, v] of Object.entries(strategy.fields as Record<string, string>)) {
      formData.append(k, v)
    }
  }
  formData.append('file', { uri, type: mimeType, name: `upload.${extension}` } as any)

  const isPresigned = strategy.method !== 'direct'
  const uploadUrl = isPresigned
    ? strategy.uploadUrl
    : `${BASE_URL}/api/storage/buckets/${BUCKET_DOCUMENTOS}/objects/${encodeURIComponent(ruta)}`

  const uploadRes = await fetch(uploadUrl, {
    method: isPresigned ? 'POST' : 'PUT',
    headers: isPresigned ? {} : authHeaders,
    body: formData,
  })

  if (!uploadRes.ok) {
    const txt = await uploadRes.text()
    return { error: `Error al subir archivo (${uploadRes.status}): ${txt.slice(0, 150)}` }
  }

  if (strategy.confirmRequired && strategy.confirmUrl) {
    const confirmRes = await fetch(`${BASE_URL}${strategy.confirmUrl}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ size: fileSize, contentType: mimeType }),
    })
    if (!confirmRes.ok) {
      const txt = await confirmRes.text()
      return { error: `Error al confirmar subida (${confirmRes.status}): ${txt.slice(0, 150)}` }
    }
  }

  const key: string = strategy.key ?? ruta
  return { path: key }
}

// ─── Obtener documentos de un mes ─────────────────────────────────────────────

export async function obtenerDocumentosMes(params: {
  hogarId: string
  mes: number
  anio: number
}): Promise<RespuestaApi<CategoriaDocumento[]>> {
  const { hogarId, mes, anio } = params

  const { data, error } = await insforge.database
    .from('documentos')
    .select('*')
    .eq('hogar_id', hogarId)
    .eq('mes', mes)
    .eq('anio', anio)

  if (error) {
    return { datos: null, error: error.message }
  }

  const documentos = data as Documento[]

  const resultado: CategoriaDocumento[] = await Promise.all(
    LISTA_CATEGORIAS.map(async (categoria) => {
      const doc = documentos.find((d) => d.categoria === categoria.id) ?? null
      if (!doc?.url_archivo) return { categoria, documento: doc }
      const urlFirmada = await generarUrlFirmada(doc.url_archivo)
      return { categoria, documento: { ...doc, url_archivo: urlFirmada } }
    })
  )

  return { datos: resultado, error: null }
}

// ─── Subir documento ──────────────────────────────────────────────────────────

export async function subirDocumento(params: {
  hogarId: string
  usuarioId: string
  categoriaId: string
  mes: number
  anio: number
  uriArchivo: string
  extension: string
  monto?: number
}): Promise<RespuestaApi<Documento>> {
  const { hogarId, usuarioId, categoriaId, mes, anio, uriArchivo, extension, monto } = params

  const mimeType = extension === 'pdf' ? 'application/pdf' : `image/${extension}`

  // 1. Construir ruta en storage
  const rutaStorage = construirRutaStorage({
    hogarId,
    anio,
    mes,
    categoria: categoriaId,
    extension,
  })

  // 2. Subir a InsForge Storage
  const resultadoSubida = await subirArchivoStorage({ uri: uriArchivo, ruta: rutaStorage, mimeType, extension })
  if ('error' in resultadoSubida) {
    return { datos: null, error: resultadoSubida.error }
  }

  // Guardar la ruta limpia en BD (no la URL completa)
  const rutaArchivo = resultadoSubida.path

  // 3. Insertar o actualizar registro en BD
  const { data, error: errorBD } = await insforge.database
    .from('documentos')
    .upsert(
      {
        hogar_id:    hogarId,
        categoria:   categoriaId,
        mes,
        anio,
        url_archivo: rutaArchivo,
        monto:       monto ?? null,
        estado:      'subido' as EstadoDocumento,
        subido_por:  usuarioId,
        subido_en:   new Date().toISOString(),
      },
      { onConflict: 'hogar_id,categoria,mes,anio' }
    )
    .select()
    .single<Documento>()

  if (errorBD) {
    return { datos: null, error: errorBD.message }
  }

  // Generar URL firmada para mostrar inmediatamente en el componente
  const urlFirmada = await generarUrlFirmada(rutaArchivo)
  return { datos: { ...data, url_archivo: urlFirmada }, error: null }
}

// ─── Actualizar monto ─────────────────────────────────────────────────────────

export async function actualizarMonto(
  documentoId: string,
  monto: number | null
): Promise<RespuestaApi<Documento>> {
  const { data, error } = await insforge.database
    .from('documentos')
    .update({ monto })
    .eq('id', documentoId)
    .select()
    .single<Documento>()

  if (error) return { datos: null, error: error.message }
  return { datos: data, error: null }
}

// ─── Eliminar documento ───────────────────────────────────────────────────────

export async function eliminarDocumento(params: {
  documentoId: string
  rutaStorage: string
}): Promise<RespuestaApi<null>> {
  const { documentoId, rutaStorage } = params

  const { error: errorStorage } = await insforge.storage
    .from(BUCKET_DOCUMENTOS)
    .remove(rutaStorage)

  if (errorStorage) {
    return { datos: null, error: errorStorage.message }
  }

  const { error: errorBD } = await insforge.database
    .from('documentos')
    .delete()
    .eq('id', documentoId)

  if (errorBD) {
    return { datos: null, error: errorBD.message }
  }

  return { datos: null, error: null }
}

// ─── Quitar documento (resetea a pendiente) ───────────────────────────────────

export async function quitarDocumento(documentoId: string): Promise<RespuestaApi<null>> {
  const { data, error: errorGet } = await insforge.database
    .from('documentos')
    .select('url_archivo')
    .eq('id', documentoId)
    .single<{ url_archivo: string | null }>()

  if (errorGet) return { datos: null, error: errorGet.message }

  if (data?.url_archivo) {
    await insforge.storage.from(BUCKET_DOCUMENTOS).remove([data.url_archivo])
  }

  const { error: errorBD } = await insforge.database
    .from('documentos')
    .delete()
    .eq('id', documentoId)

  if (errorBD) return { datos: null, error: errorBD.message }

  return { datos: null, error: null }
}

// ─── Historial por año ────────────────────────────────────────────────────────

export async function obtenerResumenAnual(params: {
  hogarId: string
  anio: number
}): Promise<RespuestaApi<Documento[]>> {
  const { hogarId, anio } = params

  const { data, error } = await insforge.database
    .from('documentos')
    .select('*')
    .eq('hogar_id', hogarId)
    .eq('anio', anio)
    .order('mes', { ascending: false })

  if (error) {
    return { datos: null, error: error.message }
  }

  const documentos = data as Documento[]
  const documentosConUrl = await Promise.all(
    documentos.map(async (doc) => {
      if (!doc.url_archivo) return doc
      const urlFirmada = await generarUrlFirmada(doc.url_archivo)
      return { ...doc, url_archivo: urlFirmada }
    })
  )
  return { datos: documentosConUrl, error: null }
}
