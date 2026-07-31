import type { Categoria, CategoriaId } from '../types'

// ─── Categorías ───────────────────────────────────────────────────────────────

export const CATEGORIAS: Record<CategoriaId, Categoria> = {
  ggcc: {
    id: 'ggcc',
    etiqueta: 'Gastos Comunes',
    icono: 'building-2',
    color: '#6366F1',
  },
  arriendo: {
    id: 'arriendo',
    etiqueta: 'Arriendo',
    icono: 'home',
    color: '#0EA5E9',
  },
  luz: {
    id: 'luz',
    etiqueta: 'Luz',
    icono: 'zap',
    color: '#F59E0B',
  },
  agua: {
    id: 'agua',
    etiqueta: 'Agua',
    icono: 'droplets',
    color: '#22D3EE',
  },
  gas: {
    id: 'gas',
    etiqueta: 'Gas',
    icono: 'flame',
    color: '#F97316',
  },
  internet: {
    id: 'internet',
    etiqueta: 'Internet',
    icono: 'wifi',
    color: '#8B5CF6',
  },
}

export const LISTA_CATEGORIAS = Object.values(CATEGORIAS)

// ─── Días de recordatorio ─────────────────────────────────────────────────────

export const DIAS_RECORDATORIO = [1, 5, 10]

// ─── Colores de estado ────────────────────────────────────────────────────────

export const COLORES_ESTADO = {
  pendiente: '#94A3B8',
  subido:    '#22C55E',
  pagado:    '#0EA5E9',
} as const

export const ETIQUETAS_ESTADO = {
  pendiente: 'Pendiente',
  subido:    'Subido',
  pagado:    'Pagado',
} as const

// ─── Paleta Modo Oscuro (fondo actual) ────────────────────────────────────────

export const COLORES_DARK = {
  fondo:           '#0F172A',
  superficie:      '#1E293B',
  superficieAlt:   '#334155',
  borde:           '#334155',
  textoPrimario:   '#F1F5F9',
  textoSecundario: '#94A3B8',
  acento:          '#6366F1',
  exito:           '#22C55E',
  advertencia:     '#F59E0B',
  error:           '#EF4444',
  blanco:          '#FFFFFF',
} as const

// ─── Paleta Modo Claro (tonos tierra) ─────────────────────────────────────────

export const COLORES_LIGHT = {
  fondo:           '#FDF6EC',
  superficie:      '#F0E0C8',
  superficieAlt:   '#DFC9A8',
  borde:           '#C8AA82',
  textoPrimario:   '#3D2B1F',
  textoSecundario: '#7A5C44',
  acento:          '#C1546A',
  exito:           '#5A7A50',
  advertencia:     '#C48840',
  error:           '#B84840',
  blanco:          '#FFFFFF',
} as const

export const COLORES = COLORES_DARK

// ─── Tipografía ───────────────────────────────────────────────────────────────

export const FUENTE = {
  xs:      11,
  sm:      13,
  md:      15,
  lg:      17,
  xl:      20,
  xxl:     26,
  display: 34,
} as const

export const ESPACIADO = {
  xs:  4,
  sm:  8,
  md:  16,
  lg:  24,
  xl:  32,
  xxl: 48,
} as const

export const RADIO = {
  sm:   8,
  md:   12,
  lg:   16,
  xl:   24,
  full: 999,
} as const
