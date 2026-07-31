import { create } from 'zustand'
import { COLORES_DARK, COLORES_LIGHT } from '../../lib/constants'

export type ModoTema = 'dark' | 'light'

export interface Colores {
  fondo: string
  superficie: string
  superficieAlt: string
  borde: string
  textoPrimario: string
  textoSecundario: string
  acento: string
  exito: string
  advertencia: string
  error: string
  blanco: string
}

interface ThemeState {
  modo: ModoTema
  colores: Colores
  toggleModo: () => void
}

const PALETAS: Record<ModoTema, Colores> = {
  dark:  COLORES_DARK,
  light: COLORES_LIGHT,
}

export const useThemeStore = create<ThemeState>((set) => ({
  modo:   'dark',
  colores: PALETAS.dark,
  toggleModo: () =>
    set((s) => {
      const nuevoModo: ModoTema = s.modo === 'dark' ? 'light' : 'dark'
      return { modo: nuevoModo, colores: PALETAS[nuevoModo] }
    }),
}))
