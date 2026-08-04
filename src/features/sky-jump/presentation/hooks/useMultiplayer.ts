import { useState, useRef, useCallback, useEffect } from 'react'
import { insforge } from '../../../../lib/insforge'
import { useAuthStore } from '../../../auth/authStore'

export type MpStatus = 'idle' | 'searching' | 'waiting' | 'matched' | 'playing'

export interface MpState {
  status:             MpStatus
  sessionId:          string | null
  opponentName:       string | null
  opponentScore:      number | null
  opponentX:          number | null
  opponentY:          number | null
  myRole:             'player1' | 'player2' | null
  opponentFinished:   boolean
  opponentFinalScore: number | null
}

const INITIAL: MpState = {
  status: 'idle', sessionId: null, opponentName: null,
  opponentScore: null, opponentX: null, opponentY: null, myRole: null,
  opponentFinished: false, opponentFinalScore: null,
}

export function useMultiplayer() {
  const { usuario } = useAuthStore()
  const myId   = usuario?.id ?? ''
  const myName = (usuario?.perfil?.nombre_completo ?? usuario?.email ?? 'Jugador') as string

  const [mpState, setMpState] = useState<MpState>(INITIAL)

  const sessionIdRef  = useRef<string | null>(null)
  const pendingScore  = useRef(0)
  const scoreTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Stable refs for realtime handlers (avoids stale closures on .off())
  const onMatchFound = useRef<(p: any) => void>(() => {})
  const onOppScore   = useRef<(p: any) => void>(() => {})
  const onOppOver    = useRef<(p: any) => void>(() => {})
  const onOppPos     = useRef<(p: any) => void>(() => {})

  const removeListeners = useCallback(() => {
    insforge.realtime.off('match_found', onMatchFound.current)
    insforge.realtime.off('opp_score',   onOppScore.current)
    insforge.realtime.off('opp_over',    onOppOver.current)
    insforge.realtime.off('opp_pos',     onOppPos.current)
  }, [])

  const disconnect = useCallback(async () => {
    if (scoreTimerRef.current) { clearInterval(scoreTimerRef.current); scoreTimerRef.current = null }
    removeListeners()
    const sid = sessionIdRef.current
    if (sid) {
      try { await insforge.realtime.unsubscribe(`sky-jump:game:${sid}`) } catch {}
    }
    sessionIdRef.current = null
    setMpState(INITIAL)
  }, [removeListeners])

  const startMatchmaking = useCallback(async () => {
    if (!myId) return
    setMpState(prev => ({ ...prev, status: 'searching' }))

    try {
      await insforge.realtime.connect()

      // Find an open session (not mine, created in the last 5 min)
      const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
      const { data: found } = await insforge.database
        .from('sky_jump_sessions')
        .select('*')
        .eq('status', 'waiting')
        .neq('player1_id', myId)
        .gte('created_at', fiveMinAgo)
        .order('created_at', { ascending: true })
        .limit(1)

      const rows = found as Array<any> | null

      if (rows && rows.length > 0) {
        // ── JOIN as player2 ─────────────────────────────────────────────────
        const session = rows[0]

        const { error } = await insforge.database
          .from('sky_jump_sessions')
          .update({ player2_id: myId, player2_name: myName, status: 'playing' })
          .eq('id', session.id)
          .eq('status', 'waiting')   // optimistic lock

        if (error) {
          // Session was taken — retry from scratch
          await disconnect()
          startMatchmaking()
          return
        }

        sessionIdRef.current = session.id

        onOppScore.current = (p: any) => {
          if (p.sid !== session.id) return
          setMpState(prev => ({ ...prev, opponentScore: p.score }))
        }
        onOppOver.current = (p: any) => {
          if (p.sid !== session.id) return
          setMpState(prev => ({ ...prev, opponentFinished: true, opponentFinalScore: p.score }))
        }
        onOppPos.current = (p: any) => {
          if (p.sid !== session.id) return
          setMpState(prev => ({ ...prev, opponentX: p.x, opponentY: p.y }))
        }

        await insforge.realtime.subscribe(`sky-jump:game:${session.id}`)
        insforge.realtime.on('opp_score', onOppScore.current)
        insforge.realtime.on('opp_over',  onOppOver.current)
        insforge.realtime.on('opp_pos',   onOppPos.current)

        // Notify player1 that player2 has joined
        await insforge.realtime.publish(
          `sky-jump:game:${session.id}`,
          'match_found',
          { sid: session.id, p2Name: myName }
        )

        setMpState({
          status: 'matched', sessionId: session.id,
          opponentName: session.player1_name, opponentScore: null,
          myRole: 'player2', opponentFinished: false, opponentFinalScore: null,
        })
        setTimeout(() => setMpState(prev => ({ ...prev, status: 'playing' })), 2500)

      } else {
        // ── CREATE and wait as player1 ──────────────────────────────────────
        const { data: newRows, error } = await insforge.database
          .from('sky_jump_sessions')
          .insert([{ player1_id: myId, player1_name: myName, status: 'waiting' }])
          .select()

        if (error || !newRows || !(newRows as any[]).length) throw error ?? new Error('insert failed')

        const sessionId = (newRows as any[])[0].id
        sessionIdRef.current = sessionId

        onMatchFound.current = (p: any) => {
          if (p.sid !== sessionId) return
          setMpState(prev => ({ ...prev, status: 'matched', opponentName: p.p2Name }))
          setTimeout(() => setMpState(prev => ({ ...prev, status: 'playing' })), 2500)
        }
        onOppScore.current = (p: any) => {
          if (p.sid !== sessionId) return
          setMpState(prev => ({ ...prev, opponentScore: p.score }))
        }
        onOppOver.current = (p: any) => {
          if (p.sid !== sessionId) return
          setMpState(prev => ({ ...prev, opponentFinished: true, opponentFinalScore: p.score }))
        }
        onOppPos.current = (p: any) => {
          if (p.sid !== sessionId) return
          setMpState(prev => ({ ...prev, opponentX: p.x, opponentY: p.y }))
        }

        await insforge.realtime.subscribe(`sky-jump:game:${sessionId}`)
        insforge.realtime.on('match_found', onMatchFound.current)
        insforge.realtime.on('opp_score',   onOppScore.current)
        insforge.realtime.on('opp_over',    onOppOver.current)
        insforge.realtime.on('opp_pos',     onOppPos.current)

        setMpState({
          status: 'waiting', sessionId,
          opponentName: null, opponentScore: null,
          myRole: 'player1', opponentFinished: false, opponentFinalScore: null,
        })
      }
    } catch (err) {
      console.error('[Multiplayer] matchmaking error:', err)
      setMpState(prev => ({ ...prev, status: 'idle' }))
    }
  }, [myId, myName, disconnect])

  const cancelMatchmaking = useCallback(async () => {
    const sid = sessionIdRef.current
    if (sid) {
      try {
        await insforge.database
          .from('sky_jump_sessions')
          .delete()
          .eq('id', sid)
          .eq('player1_id', myId)
      } catch {}
    }
    await disconnect()
  }, [myId, disconnect])

  // Call this every frame with the current score — batched and sent every 2s
  const broadcastScore = useCallback((score: number) => {
    pendingScore.current = score
  }, [])

  const broadcastPosition = useCallback(async (x: number, y: number) => {
    const sid = sessionIdRef.current
    if (!sid) return
    try {
      await insforge.realtime.publish(`sky-jump:game:${sid}`, 'opp_pos', { sid, x, y })
    } catch {}
  }, [])

  const broadcastGameOver = useCallback(async (score: number) => {
    const sid = sessionIdRef.current
    if (!sid) return
    try {
      await insforge.realtime.publish(`sky-jump:game:${sid}`, 'opp_over', { sid, score })
      await insforge.database
        .from('sky_jump_sessions')
        .update({ status: 'finished' })
        .eq('id', sid)
    } catch {}
  }, [])

  // Flush pending score to realtime every 2s while game is active
  useEffect(() => {
    if (mpState.status !== 'playing') return
    const sid = sessionIdRef.current
    if (!sid) return

    scoreTimerRef.current = setInterval(async () => {
      try {
        await insforge.realtime.publish(`sky-jump:game:${sid}`, 'opp_score', {
          sid, score: pendingScore.current,
        })
      } catch {}
    }, 2000)

    return () => {
      if (scoreTimerRef.current) { clearInterval(scoreTimerRef.current); scoreTimerRef.current = null }
    }
  }, [mpState.status])

  // Cleanup on unmount
  useEffect(() => () => { disconnect() }, [])

  return { mpState, startMatchmaking, cancelMatchmaking, broadcastScore, broadcastPosition, broadcastGameOver, disconnect }
}
