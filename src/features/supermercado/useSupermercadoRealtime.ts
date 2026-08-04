import { useEffect, useRef } from 'react'
import { io, type Socket } from 'socket.io-client'

const INSFORGE_URL      = process.env.EXPO_PUBLIC_INSFORGE_URL ?? ''
const INSFORGE_ANON_KEY = process.env.EXPO_PUBLIC_INSFORGE_ANON_KEY ?? ''
const CHANNEL           = 'supermercado'

export function useSupermercadoRealtime(onRefresh: () => void) {
  const onRefreshRef = useRef(onRefresh)
  useEffect(() => { onRefreshRef.current = onRefresh })

  useEffect(() => {
    const handler = () => onRefreshRef.current()

    const socket: Socket = io(INSFORGE_URL, {
      auth: { token: INSFORGE_ANON_KEY },
      transports: ['websocket'],
    })

    socket.on('connect', () => {
      socket.emit('realtime:subscribe', { channel: CHANNEL }, (res: any) => {
        if (res?.ok) {
          socket.on('item_added',   handler)
          socket.on('item_updated', handler)
          socket.on('item_deleted', handler)
        } else {
          console.error('[SupermercadoRealtime] subscribe fallido:', JSON.stringify(res?.error))
        }
      })
    })

    socket.on('connect_error', (err) => {
      console.error('[SupermercadoRealtime] connect_error:', err.message)
    })

    return () => {
      socket.disconnect()
    }
  }, [])
}
