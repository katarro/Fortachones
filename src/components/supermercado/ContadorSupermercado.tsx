import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useMemo } from 'react'
import type { Colores } from '../../features/theme/themeStore'
import type { ItemSupermercado } from '../../types'
import { FUENTE, ESPACIADO, RADIO } from '../../lib/constants'

export type FiltroContador = 'princesa' | 'pipe' | 'total'

interface Props {
  items:        ItemSupermercado[]
  colores:      Colores
  filtroActivo: FiltroContador | null
  onFiltrar:    (filtro: FiltroContador) => void
}

export function ContadorSupermercado({ items, colores, filtroActivo, onFiltrar }: Props) {
  const stats = useMemo(() => {
    const princesa = items.filter((i) => i.asignado_a === 'princesa')
    const pipe     = items.filter((i) => i.asignado_a === 'pipe')
    return {
      princesaComprados: princesa.filter((i) => i.comprado).length,
      princesaTotal:     princesa.length,
      pipeComprados:     pipe.filter((i) => i.comprado).length,
      pipeTotal:         pipe.length,
      totalComprados:    items.filter((i) => i.comprado).length,
      total:             items.length,
    }
  }, [items])

  const s = crearEstilos(colores)

  return (
    <View style={s.contenedor}>
      <TouchableOpacity
        style={[s.chip, filtroActivo === 'princesa' && { backgroundColor: '#EC489933', borderColor: '#EC4899' }]}
        onPress={() => onFiltrar('princesa')}
        activeOpacity={0.65}
      >
        <Text style={s.emoji}>👑</Text>
        <Text style={[s.nombre, filtroActivo === 'princesa' && { color: '#EC4899' }]}>Princesa </Text>
        <Text style={[s.conteo, filtroActivo === 'princesa' && { color: '#EC4899' }]}>{stats.princesaComprados}/{stats.princesaTotal}</Text>
      </TouchableOpacity>

      <Text style={s.sep}>•</Text>

      <TouchableOpacity
        style={[s.chip, filtroActivo === 'pipe' && { backgroundColor: '#3B82F633', borderColor: '#3B82F6' }]}
        onPress={() => onFiltrar('pipe')}
        activeOpacity={0.65}
      >
        <Text style={s.emoji}>🧔</Text>
        <Text style={[s.nombre, filtroActivo === 'pipe' && { color: '#3B82F6' }]}>Pipe </Text>
        <Text style={[s.conteo, filtroActivo === 'pipe' && { color: '#3B82F6' }]}>{stats.pipeComprados}/{stats.pipeTotal}</Text>
      </TouchableOpacity>

      <Text style={s.sep}>•</Text>

      <TouchableOpacity
        style={[s.chip, filtroActivo === 'total' && { backgroundColor: `${colores.acento}33`, borderColor: colores.acento }]}
        onPress={() => onFiltrar('total')}
        activeOpacity={0.65}
      >
        <Text style={[s.nombre, filtroActivo === 'total' && { color: colores.acento }]}>Total </Text>
        <Text style={[s.conteo, filtroActivo === 'total' && { color: colores.acento }]}>{stats.totalComprados}/{stats.total}</Text>
      </TouchableOpacity>
    </View>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    contenedor: {
      flexDirection:      'row',
      alignItems:         'center',
      justifyContent:     'center',
      flexWrap:           'wrap',
      gap:                ESPACIADO.sm,
      backgroundColor:    c.superficie,
      paddingHorizontal:  ESPACIADO.md,
      paddingVertical:    10,
      borderBottomWidth:  1,
      borderBottomColor:  c.borde,
    },
    chip: {
      flexDirection:     'row',
      alignItems:        'center',
      paddingHorizontal: 10,
      paddingVertical:   5,
      borderRadius:      RADIO.full,
      borderWidth:       1,
      borderColor:       'transparent',
      backgroundColor:   c.superficieAlt,
    },
    emoji:  { fontSize: FUENTE.sm },
    nombre: { fontSize: FUENTE.sm, color: c.textoSecundario, fontWeight: '600', marginLeft: 3 },
    conteo: { fontSize: FUENTE.sm, color: c.textoPrimario,   fontWeight: '700' },
    sep:    { fontSize: FUENTE.sm, color: c.borde },
  })
}
