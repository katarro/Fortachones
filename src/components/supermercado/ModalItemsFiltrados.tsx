import {
  Modal, View, Text, FlatList, TouchableOpacity, StyleSheet,
} from 'react-native'
import { useMemo } from 'react'
import type { Colores } from '../../features/theme/themeStore'
import type { ItemSupermercado } from '../../types'
import type { FiltroContador } from './ContadorSupermercado'
import { FUENTE, ESPACIADO, RADIO } from '../../lib/constants'

interface Props {
  visible:  boolean
  filtro:   FiltroContador | null
  items:    ItemSupermercado[]
  colores:  Colores
  onCerrar: () => void
}

const TITULO: Record<FiltroContador, string> = {
  princesa: '👑 Princesa',
  pipe:     '🧔 Pipe',
  total:    'Todos los ítems',
}

export function ModalItemsFiltrados({ visible, filtro, items, colores, onCerrar }: Props) {
  const itemsFiltrados = useMemo(() => {
    if (!filtro) return []
    if (filtro === 'total') return items
    return items.filter((i) => i.asignado_a === filtro)
  }, [items, filtro])

  const pendientes = useMemo(() => itemsFiltrados.filter((i) => !i.comprado), [itemsFiltrados])
  const comprados  = useMemo(() => itemsFiltrados.filter((i) =>  i.comprado), [itemsFiltrados])

  const s = crearEstilos(colores)

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCerrar}
    >
      <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={onCerrar} />

      <View style={s.sheet}>
        {/* Manija */}
        <View style={s.manija} />

        {/* Encabezado */}
        <View style={s.encabezado}>
          <Text style={s.titulo}>{filtro ? TITULO[filtro] : ''}</Text>
          <TouchableOpacity onPress={onCerrar} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={s.cerrar}>✕</Text>
          </TouchableOpacity>
        </View>

        {itemsFiltrados.length === 0 ? (
          <View style={s.vacio}>
            <Text style={s.vacioemoji}>🛒</Text>
            <Text style={s.vacioTexto}>Sin ítems asignados</Text>
          </View>
        ) : (
          <FlatList
            data={[...pendientes, ...comprados]}
            keyExtractor={(i) => i.id}
            contentContainerStyle={s.lista}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              pendientes.length > 0 && comprados.length > 0 ? (
                <Text style={s.seccion}>Pendientes ({pendientes.length})</Text>
              ) : null
            }
            renderItem={({ item, index }) => {
              const esPrimerComprado = index === pendientes.length && comprados.length > 0
              return (
                <>
                  {esPrimerComprado && (
                    <Text style={[s.seccion, { marginTop: ESPACIADO.sm }]}>
                      Comprados ({comprados.length})
                    </Text>
                  )}
                  <View style={[s.fila, item.comprado && s.filaComprada]}>
                    <View style={[s.checkbox, item.comprado && s.checkboxActivo]}>
                      {item.comprado && <Text style={s.checkmark}>✓</Text>}
                    </View>
                    <View style={s.info}>
                      <Text
                        style={[s.nombre, item.comprado && s.nombreComprado]}
                        numberOfLines={1}
                      >
                        {item.nombre}
                      </Text>
                      {(item.cantidad > 1 || item.unidad) && (
                        <Text style={s.detalle} numberOfLines={1}>
                          {item.cantidad}{item.unidad ? ` ${item.unidad}` : ''}
                        </Text>
                      )}
                    </View>
                    {filtro === 'total' && item.asignado_a && (
                      <Text style={s.asignado}>
                        {item.asignado_a === 'princesa' ? '👑' : '🧔'}
                      </Text>
                    )}
                  </View>
                </>
              )
            }}
          />
        )}
      </View>
    </Modal>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    overlay: {
      flex:            1,
      backgroundColor: 'rgba(0,0,0,0.45)',
    },
    sheet: {
      backgroundColor: c.fondo,
      borderTopLeftRadius:  RADIO.xl,
      borderTopRightRadius: RADIO.xl,
      paddingBottom:   32,
      maxHeight:       '80%',
    },
    manija: {
      width:           40,
      height:          4,
      borderRadius:    2,
      backgroundColor: c.borde,
      alignSelf:       'center',
      marginTop:       10,
      marginBottom:    4,
    },
    encabezado: {
      flexDirection:     'row',
      alignItems:        'center',
      justifyContent:    'space-between',
      paddingHorizontal: ESPACIADO.lg,
      paddingVertical:   ESPACIADO.md,
    },
    titulo: {
      fontSize:   FUENTE.lg,
      fontWeight: '700',
      color:      c.textoPrimario,
    },
    cerrar: {
      fontSize:   FUENTE.lg,
      color:      c.textoSecundario,
      fontWeight: '600',
    },

    lista:   { paddingHorizontal: ESPACIADO.md, paddingBottom: ESPACIADO.md },
    seccion: {
      fontSize:     FUENTE.xs,
      fontWeight:   '700',
      color:        c.textoSecundario,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      marginBottom:  ESPACIADO.xs,
      marginLeft:    ESPACIADO.xs,
    },

    fila: {
      flexDirection:   'row',
      alignItems:      'center',
      backgroundColor: c.superficie,
      borderRadius:    RADIO.lg,
      padding:         ESPACIADO.sm,
      marginBottom:    ESPACIADO.xs,
      gap:             ESPACIADO.sm,
    },
    filaComprada: { opacity: 0.55 },

    checkbox: {
      width:          24,
      height:         24,
      borderRadius:   12,
      borderWidth:    2,
      borderColor:    c.borde,
      alignItems:     'center',
      justifyContent: 'center',
      flexShrink:     0,
    },
    checkboxActivo: {
      backgroundColor: c.exito,
      borderColor:     c.exito,
    },
    checkmark: { color: '#fff', fontSize: 13, fontWeight: '700' },

    info: { flex: 1, gap: 2, minWidth: 0 },
    nombre: {
      fontSize:   FUENTE.md,
      fontWeight: '600',
      color:      c.textoPrimario,
    },
    nombreComprado: {
      textDecorationLine: 'line-through',
      color:              c.textoSecundario,
    },
    detalle:  { fontSize: FUENTE.xs, color: c.textoSecundario },
    asignado: { fontSize: FUENTE.md, flexShrink: 0 },

    vacio: {
      alignItems:     'center',
      justifyContent: 'center',
      paddingVertical: ESPACIADO.xxl,
      gap:             ESPACIADO.sm,
    },
    vacioemoji: { fontSize: 40 },
    vacioTexto: { fontSize: FUENTE.md, color: c.textoSecundario, fontWeight: '600' },
  })
}
