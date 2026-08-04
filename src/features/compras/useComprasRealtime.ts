import { useEffect, useRef } from 'react'
import { io, type Socket } from 'socket.io-client'

const INSFORGE_URL      = process.env.EXPO_PUBLIC_INSFORGE_URL ?? ''
const INSFORGE_ANON_KEY = process.env.EXPO_PUBLIC_INSFORGE_ANON_KEY ?? ''

export function useComprasRealtime(
  hogarId: string | null | undefined,
  onRefresh: () => void,
) {
  const channel = hogarId ? `compras:${hogarId}` : null
  const onRefreshRef = useRef(onRefresh)
  useEffect(() => { onRefreshRef.current = onRefresh })

  useEffect(() => {
    if (!channel) return

    const handler = () => onRefreshRef.current()

    const socket: Socket = io(INSFORGE_URL, {
      auth: { token: INSFORGE_ANON_KEY },
      transports: ['websocket'],
    })

    socket.on('connect', () => {
      socket.emit('realtime:subscribe', { channel }, (res: any) => {
        if (res?.ok) {
          socket.on('compra_added',   handler)
          socket.on('compra_updated', handler)
          socket.on('compra_deleted', handler)
        } else {
          console.error('[ComprasRealtime] subscribe fallido:', JSON.stringify(res?.error))
        }
      })
    })

    socket.on('connect_error', (err) => {
      console.error('[ComprasRealtime] connect_error:', err.message)
    })

    return () => {
      socket.disconnect()
    }
  }, [channel])
}
