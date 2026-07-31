import { create } from 'zustand'
import type { UsuarioAuth } from '../../types'

// ─── Estado ───────────────────────────────────────────────────────────────────

interface EstadoAuth {
  usuario: UsuarioAuth | null
  cargando: boolean
  autenticado: boolean

  // Acciones
  setUsuario: (usuario: UsuarioAuth | null) => void
  setCargando: (cargando: boolean) => void
  reset: () => void
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAuthStore = create<EstadoAuth>((set) => ({
  usuario: null,
  cargando: true,
  autenticado: false,

  setUsuario: (usuario) =>
    set({
      usuario,
      autenticado: usuario !== null,
      cargando: false,
    }),

  setCargando: (cargando) => set({ cargando }),

  reset: () =>
    set({
      usuario: null,
      autenticado: false,
      cargando: false,
    }),
}))
