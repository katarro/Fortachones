import { obtenerHighScore } from '../infrastructure/gameResultRepository'
import type { RespuestaApi } from '../../../types'

export async function getHighScore(
  usuarioId: string,
): Promise<RespuestaApi<number>> {
  return obtenerHighScore(usuarioId)
}
