import { create } from 'zustand'

export const TAB_ORDER = ['history', 'index', 'compras-futuras'] as const

export function tabIndexOf(name: string): number {
  const i = (TAB_ORDER as readonly string[]).indexOf(name)
  return i === -1 ? 1 : i
}

interface TabNavState {
  previousTabIndex: number
  requestedTabIndex: number | null
  requestedJuego: boolean
  setPreviousTabIndex: (index: number) => void
  requestTab: (index: number) => void
  clearRequestedTab: () => void
  requestJuego: () => void
  clearRequestedJuego: () => void
}

export const useTabNavStore = create<TabNavState>((set) => ({
  previousTabIndex:    1,
  requestedTabIndex:   null,
  requestedJuego:      false,
  setPreviousTabIndex: (index) => set({ previousTabIndex: index }),
  requestTab:          (index) => set({ requestedTabIndex: index }),
  clearRequestedTab:   ()      => set({ requestedTabIndex: null }),
  requestJuego:        ()      => set({ requestedJuego: true }),
  clearRequestedJuego: ()      => set({ requestedJuego: false }),
}))
