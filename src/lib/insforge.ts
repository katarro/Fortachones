import { createClient } from '@insforge/sdk'

// ─── Variables de entorno ─────────────────────────────────────────────────────

const INSFORGE_URL = process.env.EXPO_PUBLIC_INSFORGE_URL ?? ''
const INSFORGE_ANON_KEY = process.env.EXPO_PUBLIC_INSFORGE_ANON_KEY ?? ''

if (!INSFORGE_URL || !INSFORGE_ANON_KEY) {
  throw new Error(
    'Faltan variables de entorno: EXPO_PUBLIC_INSFORGE_URL y EXPO_PUBLIC_INSFORGE_ANON_KEY'
  )
}

// ─── Cliente singleton ────────────────────────────────────────────────────────

export const insforge = createClient({
  baseUrl: INSFORGE_URL,
  anonKey: INSFORGE_ANON_KEY,
  isServerMode: true,
})

// ─── Helpers de Storage ───────────────────────────────────────────────────────

export const BUCKET_DOCUMENTOS = 'Documentos'

/**
 * Genera la ruta del archivo en storage
 * Formato: hogar_id/anio/mes/categoria.ext
 */
export function construirRutaStorage(params: {
  hogarId: string
  anio: number
  mes: number
  categoria: string
  extension: string
}): string {
  const { hogarId, anio, mes, categoria, extension } = params
  const mesPadded = String(mes).padStart(2, '0')
  return `${hogarId}/${anio}/${mesPadded}/${categoria}.${extension}`
}

