import { useState, useCallback, useEffect } from 'react'
import { useAuthStore } from '../auth/authStore'
import type { ItemSupermercado, AsignadoA } from '../../types'
import {
  obtenerItems,
  agregarItem,
  actualizarItem,
  asignarItem,
  toggleCompradoItem,
  eliminarItem,
} from './supermercadoService'
import { useSupermercadoRealtime } from './useSupermercadoRealtime'

export function useSupermercado() {
  const usuario = useAuthStore((s) => s.usuario)
  const [items, setItems]       = useState<ItemSupermercado[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError]       = useState<string | null>(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)
    const { datos, error: err } = await obtenerItems()
    setCargando(false)
    if (err) { setError(err); return }
    setItems(datos ?? [])
  }, [])

  useEffect(() => { cargar() }, [cargar])

  useSupermercadoRealtime(cargar)

  const agregar = useCallback(async (params: {
    nombre: string
    cantidad: number
    unidad: string | null
  }): Promise<{ error: string | null }> => {
    const { datos, error: err } = await agregarItem({
      ...params,
      creadoPor: usuario?.email ?? null,
    })
    if (err || !datos) return { error: err }
    setItems((prev) => [datos, ...prev])
    return { error: null }
  }, [usuario])

  const actualizar = useCallback(async (
    id: string,
    cambios: { nombre?: string; cantidad?: number; unidad?: string | null },
  ): Promise<{ error: string | null }> => {
    const { datos, error: err } = await actualizarItem(id, cambios)
    if (err || !datos) return { error: err }
    setItems((prev) => prev.map((i) => i.id === id ? datos : i))
    return { error: null }
  }, [])

  const asignar = useCallback(async (id: string, asignadoA: AsignadoA | null) => {
    // Optimistic
    setItems((prev) => prev.map((i) => i.id === id ? { ...i, asignado_a: asignadoA } : i))
    const { datos, error: err } = await asignarItem(id, asignadoA)
    if (err || !datos) {
      // Revert
      cargar()
      return
    }
    setItems((prev) => prev.map((i) => i.id === id ? datos : i))
  }, [cargar])

  const toggleComprado = useCallback(async (id: string) => {
    const item = items.find((i) => i.id === id)
    if (!item) return
    const nuevoValor = !item.comprado
    const email = usuario?.email ?? null
    // Optimistic
    setItems((prev) => prev.map((i) =>
      i.id === id ? { ...i, comprado: nuevoValor, comprado_por: nuevoValor ? email : null } : i,
    ))
    const { error: err } = await toggleCompradoItem(id, nuevoValor, email)
    if (err) {
      // Revert
      setItems((prev) => prev.map((i) => i.id === id ? item : i))
    }
  }, [items, usuario])

  const eliminar = useCallback(async (id: string): Promise<{ error: string | null }> => {
    const { error: err } = await eliminarItem(id)
    if (err) return { error: err }
    setItems((prev) => prev.filter((i) => i.id !== id))
    return { error: null }
  }, [])

  return { items, cargando, error, cargar, agregar, actualizar, asignar, toggleComprado, eliminar }
}
