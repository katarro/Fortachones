import { create } from 'zustand'

interface SidebarState {
  visible: boolean
  abrir: () => void
  cerrar: () => void
}

export const useSidebarStore = create<SidebarState>((set) => ({
  visible: false,
  abrir: () => set({ visible: true }),
  cerrar: () => set({ visible: false }),
}))
