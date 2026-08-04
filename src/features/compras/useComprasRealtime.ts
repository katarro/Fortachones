import { useEffect, useRef } from 'react'
import { insforge } from '../../lib/insforge'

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

    async function setup() {
      try {
        await insforge.realtime.connect()
        const response = await insforge.realtime.subscribe(channel!)
        if (!response.ok) {
          console.error('[ComprasRealtime] subscribe fallido:', response.error)
          return
        }
        insforge.realtime.on('compra_added',   handler)
        insforge.realtime.on('compra_updated', handler)
        insforge.realtime.on('compra_deleted', handler)
      } catch (e) {
        console.error('[ComprasRealtime] setup error:', e)
      }
    }

    setup()

    return () => {
      insforge.realtime.off('compra_added',   handler)
      insforge.realtime.off('compra_updated', handler)
      insforge.realtime.off('compra_deleted', handler)
      insforge.realtime.unsubscribe(channel!).catch(() => {})
    }
  }, [channel])
}
