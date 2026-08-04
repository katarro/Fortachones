import { insforge } from '../../lib/insforge'
import type { ItemSupermercado, AsignadoA, RespuestaApi } from '../../types'

export async function obtenerItems(): Promise<RespuestaApi<ItemSupermercado[]>> {
  const { data, error } = await insforge.database
    .from('items_supermercado')
    .select('*')
    .order('creado_en', { ascending: false })

  if (error) return { datos: null, error: error.message }
  return { datos: data as ItemSupermercado[], error: null }
}

export async function agregarItem(params: {
  nombre: string
  cantidad: number
  unidad: string | null
  creadoPor: string | null
}): Promise<RespuestaApi<ItemSupermercado>> {
  const { nombre, cantidad, unidad, creadoPor } = params
  const { data, error } = await insforge.database
    .from('items_supermercado')
    .insert([{
      nombre:     nombre.trim(),
      cantidad,
      unidad:     unidad?.trim() || null,
      creado_por: creadoPor,
    }])
    .select()
    .single<ItemSupermercado>()

  if (error) return { datos: null, error: error.message }
  return { datos: data, error: null }
}

export async function actualizarItem(
  id: string,
  cambios: { nombre?: string; cantidad?: number; unidad?: string | null },
): Promise<RespuestaApi<ItemSupermercado>> {
  const payload: Record<string, unknown> = {}
  if (cambios.nombre   !== undefined) payload.nombre  = cambios.nombre.trim()
  if (cambios.cantidad !== undefined) payload.cantidad = cambios.cantidad
  if (cambios.unidad   !== undefined) payload.unidad   = cambios.unidad?.trim() || null

  const { data, error } = await insforge.database
    .from('items_supermercado')
    .update(payload)
    .eq('id', id)
    .select()
    .single<ItemSupermercado>()

  if (error) return { datos: null, error: error.message }
  return { datos: data, error: null }
}

export async function asignarItem(
  id: string,
  asignadoA: AsignadoA | null,
): Promise<RespuestaApi<ItemSupermercado>> {
  const { data, error } = await insforge.database
    .from('items_supermercado')
    .update({ asignado_a: asignadoA })
    .eq('id', id)
    .select()
    .single<ItemSupermercado>()

  if (error) return { datos: null, error: error.message }
  return { datos: data, error: null }
}

export async function toggleCompradoItem(
  id: string,
  comprado: boolean,
  compradoPor: string | null,
): Promise<RespuestaApi<ItemSupermercado>> {
  const { data, error } = await insforge.database
    .from('items_supermercado')
    .update({ comprado, comprado_por: comprado ? compradoPor : null })
    .eq('id', id)
    .select()
    .single<ItemSupermercado>()

  if (error) return { datos: null, error: error.message }
  return { datos: data, error: null }
}

export async function eliminarItem(id: string): Promise<RespuestaApi<null>> {
  const { error } = await insforge.database
    .from('items_supermercado')
    .delete()
    .eq('id', id)

  if (error) return { datos: null, error: error.message }
  return { datos: null, error: null }
}
