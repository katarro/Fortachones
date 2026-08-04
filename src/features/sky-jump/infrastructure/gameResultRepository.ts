import { insforge } from '../../../lib/insforge'
import type { RespuestaApi } from '../../../types'
import type { GameResult, SkyJumpScore } from '../domain/types'

export async function guardarResultado(
  usuarioId: string,
  result: GameResult,
): Promise<RespuestaApi<void>> {
  const { error } = await insforge.database
    .from('sky_jump_scores')
    .insert([{
      usuario_id: usuarioId,
      score:      result.score,
      hearts:     result.hearts,
      max_level:  result.maxLevel,
      played_at:  new Date().toISOString(),
    }])

  if (error) return { datos: null, error: error.message }
  return { datos: undefined as unknown as void, error: null }
}

export async function obtenerHighScore(
  usuarioId: string,
): Promise<RespuestaApi<number>> {
  const { data, error } = await insforge.database
    .from('sky_jump_scores')
    .select('score')
    .eq('usuario_id', usuarioId)
    .order('score', { ascending: false })
    .limit(1)

  if (error) return { datos: null, error: error.message }

  const rows = data as Array<Pick<SkyJumpScore, 'score'>> | null
  return { datos: rows?.[0]?.score ?? 0, error: null }
}
