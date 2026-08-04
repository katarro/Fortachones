import { useState, useEffect } from 'react'
import { getHighScore } from '../../application/getHighScoreUseCase'

export function useHighScore(usuarioId: string | undefined) {
  const [highScore, setHighScore] = useState<number | null>(null)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState<string | null>(null)

  useEffect(() => {
    if (!usuarioId) return

    setLoading(true)
    getHighScore(usuarioId).then(({ datos, error: err }) => {
      setLoading(false)
      if (err) {
        setError(err)
      } else {
        setHighScore(datos ?? 0)
      }
    })
  }, [usuarioId])

  const refresh = () => {
    if (!usuarioId) return
    setLoading(true)
    getHighScore(usuarioId).then(({ datos, error: err }) => {
      setLoading(false)
      if (!err) setHighScore(datos ?? 0)
    })
  }

  return { highScore, loading, error, refresh }
}
