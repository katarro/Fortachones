import { useState, useCallback } from 'react'
import { saveGameResult } from '../../application/saveGameResultUseCase'
import type { GameResult } from '../../domain/types'

export function useSaveResult() {
  const [saving, setSaving]   = useState(false)
  const [saved, setSaved]     = useState(false)
  const [error, setError]     = useState<string | null>(null)

  const save = useCallback(async (usuarioId: string, result: GameResult) => {
    setSaving(true)
    setSaved(false)
    setError(null)

    const { error: err } = await saveGameResult(usuarioId, result)

    setSaving(false)
    if (err) {
      setError(err)
    } else {
      setSaved(true)
    }
  }, [])

  return { save, saving, saved, error }
}
