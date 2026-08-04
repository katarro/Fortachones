import { guardarResultado } from '../infrastructure/gameResultRepository'
import type { GameResult } from '../domain/types'
import type { RespuestaApi } from '../../../types'

export async function saveGameResult(
  usuarioId: string,
  result: GameResult,
): Promise<RespuestaApi<void>> {
  return guardarResultado(usuarioId, result)
}
