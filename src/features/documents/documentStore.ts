import { create } from 'zustand'
import type { CategoriaDocumento } from '../../types'

// ─── Estado ───────────────────────────────────────────────────────────────────

interface EstadoDocumentos {
  mesActual: number
  anioActual: number
  categoriaDocumentos: CategoriaDocumento[]
  cargando: boolean
  error: string | null
  ultimaActualizacion: number

  // Acciones
  setPeriodoActual: (mes: number, anio: number) => void
  setCategoriaDocumentos: (docs: CategoriaDocumento[]) => void
  setCargando: (cargando: boolean) => void
  setError: (error: string | null) => void
  irMesAnterior: () => void
  irMesSiguiente: () => void
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getMesAnterior(mes: number, anio: number) {
  return mes === 1
    ? { mes: 12, anio: anio - 1 }
    : { mes: mes - 1, anio }
}

function getMesSiguiente(mes: number, anio: number) {
  return mes === 12
    ? { mes: 1, anio: anio + 1 }
    : { mes: mes + 1, anio }
}

// ─── Store ────────────────────────────────────────────────────────────────────

const ahora = new Date()

export const useDocumentStore = create<EstadoDocumentos>((set, get) => ({
  mesActual:            ahora.getMonth() + 1,
  anioActual:           ahora.getFullYear(),
  categoriaDocumentos:  [],
  cargando:             false,
  error:                null,
  ultimaActualizacion:  0,

  setPeriodoActual: (mes, anio) =>
    set({ mesActual: mes, anioActual: anio }),

  setCategoriaDocumentos: (categoriaDocumentos) =>
    set({ categoriaDocumentos, cargando: false, ultimaActualizacion: Date.now() }),

  setCargando: (cargando) => set({ cargando }),

  setError: (error) => set({ error, cargando: false }),

  irMesAnterior: () => {
    const { mesActual, anioActual } = get()
    const prev = getMesAnterior(mesActual, anioActual)
    set({ mesActual: prev.mes, anioActual: prev.anio })
  },

  irMesSiguiente: () => {
    const { mesActual, anioActual } = get()
    const next = getMesSiguiente(mesActual, anioActual)
    const hoy = new Date()
    const esHoyOMasTarde =
      next.anio > hoy.getFullYear() ||
      (next.anio === hoy.getFullYear() && next.mes > hoy.getMonth() + 1)

    if (esHoyOMasTarde) return
    set({ mesActual: next.mes, anioActual: next.anio })
  },
}))
