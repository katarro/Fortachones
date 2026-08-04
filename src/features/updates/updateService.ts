import * as IntentLauncher from 'expo-intent-launcher'
import { Platform } from 'react-native'
import Constants from 'expo-constants'

// ─── CONFIGURA AQUÍ tu URL de version.json ───────────────────────────────────
// Sube el archivo version.json a GitHub (u otro servidor) y pega la URL raw.
// Formato del archivo:
//   { "version": "1.0.1", "downloadUrl": "https://...ruta.apk", "notas": "..." }
const VERSION_URL =
  'https://raw.githubusercontent.com/katarro/Fortachones/master/version.json'
// ─────────────────────────────────────────────────────────────────────────────

export interface InfoVersion {
  version:     string
  downloadUrl: string
  notas?:      string
}

export interface ResultadoVerificacion {
  hayActualizacion: boolean
  versionActual:    string
  info?:            InfoVersion
  error?:           string
}

function esVersionMasNueva(actual: string, remota: string): boolean {
  const partes = (v: string) =>
    v.split('.').map((n) => parseInt(n, 10) || 0)
  const [ma, mi, pa] = partes(actual)
  const [mr, mir, pr] = partes(remota)
  if (mr > ma)  return true
  if (mr < ma)  return false
  if (mir > mi) return true
  if (mir < mi) return false
  return pr > pa
}

export async function verificarActualizacion(): Promise<ResultadoVerificacion> {
  const versionActual = Constants.expoConfig?.version ?? '1.0.0'

  try {
    const respuesta = await fetch(VERSION_URL, { cache: 'no-store' })
    if (!respuesta.ok) throw new Error(`Error HTTP ${respuesta.status}`)

    const info: InfoVersion = await respuesta.json()
    const hayActualizacion = esVersionMasNueva(versionActual, info.version)

    return { hayActualizacion, versionActual, info }
  } catch (e: any) {
    return {
      hayActualizacion: false,
      versionActual,
      error: e?.message ?? 'Error desconocido',
    }
  }
}

export async function descargarEInstalar(
  downloadUrl: string,
  alProgreso?: (progreso: number) => void,
): Promise<{ error?: string }> {
  if (Platform.OS !== 'android') {
    return { error: 'La actualización directa solo está disponible en Android.' }
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const FileSystem = require('expo-file-system') as typeof import('expo-file-system')

    const rutaLocal = (FileSystem.cacheDirectory ?? '') + 'fortachones-update.apk'

    await FileSystem.deleteAsync(rutaLocal, { idempotent: true })

    const descarga = FileSystem.createDownloadResumable(
      downloadUrl,
      rutaLocal,
      {},
      ({ totalBytesWritten, totalBytesExpectedToWrite }) => {
        const pct = totalBytesExpectedToWrite > 0
          ? totalBytesWritten / totalBytesExpectedToWrite
          : 0
        alProgreso?.(pct)
      },
    )

    const resultado = await descarga.downloadAsync()
    if (!resultado?.uri) throw new Error('La descarga no devolvió un archivo.')

    const contentUri = await FileSystem.getContentUriAsync(resultado.uri)

    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data:  contentUri,
      flags: 1,           // FLAG_GRANT_READ_URI_PERMISSION
      type:  'application/vnd.android.package-archive',
    })

    return {}
  } catch (e: any) {
    return { error: e?.message ?? 'Error al instalar.' }
  }
}
