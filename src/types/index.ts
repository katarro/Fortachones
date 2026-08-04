// ─── Categorías ───────────────────────────────────────────────────────────────

export type CategoriaId =
  | 'ggcc'
  | 'arriendo'
  | 'luz'
  | 'agua'
  | 'gas'
  | 'internet'

export interface Categoria {
  id: CategoriaId
  etiqueta: string
  icono: string
  color: string
}

// ─── Usuarios y Hogar ─────────────────────────────────────────────────────────

export interface Perfil {
  id: string
  nombre_completo: string
  hogar_id: string | null
  creado_en: string
}

export interface Hogar {
  id: string
  nombre: string
  creado_por: string
  creado_en: string
}

// ─── Documentos ───────────────────────────────────────────────────────────────

export type EstadoDocumento = 'pendiente' | 'subido'

export interface Documento {
  id: string
  hogar_id: string
  categoria: CategoriaId
  mes: number
  anio: number
  url_archivo: string | null
  monto: number | null
  estado: EstadoDocumento
  subido_por: string | null
  subido_en: string | null
  creado_en: string
}

// Vista enriquecida para el dashboard
export interface CategoriaDocumento {
  categoria: Categoria
  documento: Documento | null
}

// ─── Notificaciones ───────────────────────────────────────────────────────────

export interface ConfiguracionNotificacion {
  id: string
  usuario_id: string
  categoria: CategoriaId
  habilitado: boolean
  hora_notificacion: number
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface UsuarioAuth {
  id: string
  email: string
  perfil: Perfil | null
}

// ─── Compras Futuras ──────────────────────────────────────────────────────────

export interface CompraFutura {
  id: string
  hogar_id: string
  nombre: string
  descripcion: string | null
  cantidad: number
  foto_url: string | null
  comprado: boolean
  creado_por: string | null
  creado_en: string
  perfiles: { nombre_completo: string } | null
}

// ─── Supermercado ─────────────────────────────────────────────────────────────

export type AsignadoA = 'princesa' | 'pipe'

export interface ItemSupermercado {
  id: string
  nombre: string
  cantidad: number
  unidad: string | null
  asignado_a: AsignadoA | null
  comprado: boolean
  comprado_por: string | null
  creado_en: string
  actualizado_en: string
  creado_por: string | null
}

// ─── API responses ────────────────────────────────────────────────────────────

export interface RespuestaApi<T> {
  datos: T | null
  error: string | null
}
