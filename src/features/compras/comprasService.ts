import { Platform } from 'react-native'
import * as FileSystem from 'expo-file-system/legacy'
import { insforge, BUCKET_DOCUMENTOS } from '../../lib/insforge'
import type { CompraFutura, RespuestaApi } from '../../types'

const BASE_URL = process.env.EXPO_PUBLIC_INSFORGE_URL ?? ''
const ANON_KEY = process.env.EXPO_PUBLIC_INSFORGE_ANON_KEY ?? ''

// En web el SDK maneja el Blob correctamente.
// En native (Hermes) el SDK no puede fijar el MIME type del Blob, por lo que
// el upload a S3 presigned falla por Content-Type incorrecto. La solución es
// replicar el flujo upload-strategy → S3 → confirm usando FormData nativo de
// React Native, que resuelve el archivo desde disco sin pasar por el API de Blob.
async function subirArchivoStorage(params: {
  uri: string
  ruta: string
  mimeType: string
  extension: string
}): Promise<{ url: string } | { error: string }> {
  const { uri, ruta, mimeType, extension } = params

  if (Platform.OS === 'web') {
    const response = await fetch(uri)
    const blob = await response.blob()
    const { data, error } = await insforge.storage.from(BUCKET_DOCUMENTOS).upload(ruta, blob)
    if (error || !data) return { error: error?.message ?? 'Error al subir archivo' }
    return { url: data.url }
  }

  const authHeaders = insforge.getHttpClient().getHeaders()
  if (!authHeaders['Authorization']) return { error: 'Sesión no encontrada' }

  // Tamaño del archivo (metadatos, sin leer contenido)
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
    return { error: `Error al subir foto (${uploadRes.status}): ${txt.slice(0, 150)}` }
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
  return { url: `${BASE_URL}/api/storage/buckets/${BUCKET_DOCUMENTOS}/objects/${key}` }
}

function extraerRutaStorage(url: string): string | null {
  const match = url.match(/\/objects\/([^?]+)/)
  return match ? decodeURIComponent(match[1]) : null
}

export async function obtenerComprasFuturas(
  hogarId: string
): Promise<RespuestaApi<CompraFutura[]>> {
  const { data, error } = await insforge.database
    .from('compras_futuras')
    .select('*, perfiles:creado_por(nombre_completo)')
    .eq('hogar_id', hogarId)
    .order('creado_en', { ascending: false })

  if (error) return { datos: null, error: error.message }

  const items = data as CompraFutura[]

  // Extraer rutas de los items con foto y generar signed URLs en lote (1h)
  const rutasPorIndice: { ruta: string; idx: number }[] = []
  items.forEach((item, idx) => {
    if (!item.foto_url) return
    const ruta = extraerRutaStorage(item.foto_url)
    if (ruta) rutasPorIndice.push({ ruta, idx })
  })

  if (rutasPorIndice.length === 0) return { datos: items, error: null }

  const { data: signedData } = await insforge.storage
    .from(BUCKET_DOCUMENTOS)
    .createSignedUrls(rutasPorIndice.map((r) => r.ruta), 3600)

  if (!signedData) return { datos: items, error: null }

  const resultado = [...items]
  signedData.forEach((sd: { path: string; signedUrl?: string | null }) => {
    if (!sd.signedUrl) return
    rutasPorIndice
      .filter((r) => r.ruta === sd.path)
      .forEach(({ idx }) => {
        resultado[idx] = { ...resultado[idx], foto_url: sd.signedUrl! }
      })
  })

  return { datos: resultado, error: null }
}

export async function agregarCompraFutura(params: {
  hogarId: string
  usuarioId: string
  nombre: string
  descripcion: string
  cantidad: number
  fotoUri?: string
  fotoExtension?: string
}): Promise<RespuestaApi<CompraFutura>> {
  const { hogarId, usuarioId, nombre, descripcion, cantidad, fotoUri, fotoExtension } = params

  let foto_url: string | null = null

  if (fotoUri && fotoExtension) {
    const mimeType = fotoExtension === 'jpg' ? 'image/jpeg' : `image/${fotoExtension}`
    const ruta = `compras/${hogarId}/${Date.now()}.${fotoExtension}`
    const resultado = await subirArchivoStorage({ uri: fotoUri, ruta, mimeType, extension: fotoExtension })
    if ('error' in resultado) return { datos: null, error: resultado.error }
    foto_url = resultado.url
  }

  const { data, error } = await insforge.database
    .from('compras_futuras')
    .insert([{
      hogar_id:   hogarId,
      nombre:     nombre.trim(),
      descripcion: descripcion.trim() || null,
      cantidad,
      foto_url,
      creado_por: usuarioId,
    }])
    .select('*, perfiles:creado_por(nombre_completo)')
    .single<CompraFutura>()

  if (error) return { datos: null, error: error.message }

  // Firmar la URL de la foto recién insertada para que sea visible de inmediato
  if (data.foto_url) {
    const ruta = extraerRutaStorage(data.foto_url)
    if (ruta) {
      const { data: sd } = await insforge.storage
        .from(BUCKET_DOCUMENTOS)
        .createSignedUrl(ruta, 3600)
      if (sd?.signedUrl) data.foto_url = sd.signedUrl
    }
  }

  return { datos: data, error: null }
}

export async function actualizarCompraFutura(params: {
  id: string
  hogarId: string
  nombre: string
  descripcion: string
  cantidad: number
  comprado?: boolean
  nuevaFotoUri?: string
  nuevaFotoExtension?: string
  eliminarFoto?: boolean
}): Promise<RespuestaApi<CompraFutura>> {
  const { id, hogarId, nombre, descripcion, cantidad, comprado, nuevaFotoUri, nuevaFotoExtension, eliminarFoto } = params

  const payload: Record<string, unknown> = {
    nombre:      nombre.trim(),
    descripcion: descripcion.trim() || null,
    cantidad,
    ...(comprado !== undefined && { comprado }),
  }

  if (nuevaFotoUri && nuevaFotoExtension) {
    const mimeType = nuevaFotoExtension === 'jpg' ? 'image/jpeg' : `image/${nuevaFotoExtension}`
    const ruta = `compras/${hogarId}/${Date.now()}.${nuevaFotoExtension}`
    const resultado = await subirArchivoStorage({ uri: nuevaFotoUri, ruta, mimeType, extension: nuevaFotoExtension })
    if ('error' in resultado) return { datos: null, error: resultado.error }
    payload.foto_url = resultado.url
  } else if (eliminarFoto) {
    payload.foto_url = null
  }

  const { data, error } = await insforge.database
    .from('compras_futuras')
    .update(payload)
    .eq('id', id)
    .select('*, perfiles:creado_por(nombre_completo)')
    .single<CompraFutura>()

  if (error) return { datos: null, error: error.message }

  if (data.foto_url) {
    const ruta = extraerRutaStorage(data.foto_url)
    if (ruta) {
      const { data: sd } = await insforge.storage.from(BUCKET_DOCUMENTOS).createSignedUrl(ruta, 3600)
      if (sd?.signedUrl) data.foto_url = sd.signedUrl
    }
  }

  return { datos: data, error: null }
}

export async function eliminarCompraFutura(id: string): Promise<RespuestaApi<null>> {
  const { error } = await insforge.database
    .from('compras_futuras')
    .delete()
    .eq('id', id)

  if (error) return { datos: null, error: error.message }
  return { datos: null, error: null }
}

export async function marcarComoComprado(id: string): Promise<RespuestaApi<CompraFutura>> {
  const { data, error } = await insforge.database
    .from('compras_futuras')
    .update({ comprado: true })
    .eq('id', id)
    .select('*, perfiles:creado_por(nombre_completo)')
    .single<CompraFutura>()

  if (error) return { datos: null, error: error.message }
  return { datos: data, error: null }
}
