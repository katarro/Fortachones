import { useRef } from 'react'
import {
  View, Text, Animated, PanResponder, TouchableOpacity, StyleSheet,
} from 'react-native'
import type { Colores } from '../../features/theme/themeStore'
import type { ItemSupermercado, AsignadoA } from '../../types'
import { FUENTE, ESPACIADO, RADIO } from '../../lib/constants'

const REVEAL_WIDTH    = 88
const SWIPE_THRESHOLD = 55
const COLOR_PIPE      = '#3B82F6'
const COLOR_PRINCESA  = '#EC4899'

interface Props {
  item:             ItemSupermercado
  colores:          Colores
  onToggleComprado: (id: string) => void
  onAsignar:        (id: string, asignadoA: AsignadoA | null) => void
  onEditar:         (item: ItemSupermercado) => void
  onEliminar:       (id: string) => void
}

export function ItemSupermercadoCard({
  item, colores, onToggleComprado, onAsignar, onEditar, onEliminar,
}: Props) {
  const translateX = useRef(new Animated.Value(0)).current

  // ── Refs para handlers — evita stale closure en el PanResponder ──────────────
  const springBackRef     = useRef(() => {})
  const handleSwipeLeftRef  = useRef(() => {})
  const handleSwipeRightRef = useRef(() => {})

  springBackRef.current = () => {
    Animated.spring(translateX, {
      toValue:         0,
      useNativeDriver: true,
      tension:         120,
      friction:        14,
    }).start()
  }

  // swipe derecha → Princesa  |  swipe izquierda → Pipe
  handleSwipeRightRef.current = () => {
    const nueva: AsignadoA | null = item.asignado_a === 'princesa' ? null : 'princesa'
    onAsignar(item.id, nueva)
  }

  handleSwipeLeftRef.current = () => {
    const nueva: AsignadoA | null = item.asignado_a === 'pipe' ? null : 'pipe'
    onAsignar(item.id, nueva)
  }

  // ── PanResponder — creado una sola vez, llama a refs siempre actualizadas ────
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder:  (_, { dx, dy }) =>
        Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.5,

      onPanResponderGrant: () => {
        translateX.stopAnimation()
      },

      onPanResponderMove: (_, { dx }) => {
        translateX.setValue(Math.max(-REVEAL_WIDTH, Math.min(REVEAL_WIDTH, dx)))
      },

      onPanResponderRelease: (_, { dx, vx }) => {
        const swipedLeft  = dx < -SWIPE_THRESHOLD || (vx < -0.6 && dx < -20)
        const swipedRight = dx >  SWIPE_THRESHOLD || (vx >  0.6 && dx >  20)
        if (swipedLeft)  handleSwipeLeftRef.current()
        if (swipedRight) handleSwipeRightRef.current()
        springBackRef.current()
      },

      onPanResponderTerminate: () => { springBackRef.current() },
    })
  ).current

  // ── Interpolaciones de opacidad para acciones de fondo ───────────────────────
  const pipeOpacity = translateX.interpolate({
    inputRange:  [0, REVEAL_WIDTH],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  })
  const princesaOpacity = translateX.interpolate({
    inputRange:  [-REVEAL_WIDTH, 0],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  })

  const s = crearEstilos(colores)

  const asignadoLabel =
    item.asignado_a === 'princesa' ? 'Princesa' :
    item.asignado_a === 'pipe'     ? 'Pipe'     :
    'Sin asignar'

  const asignadoEmoji =
    item.asignado_a === 'princesa' ? '👑' :
    item.asignado_a === 'pipe'     ? '🧔' :
    null

  const badgeColor =
    item.asignado_a === 'princesa' ? COLOR_PRINCESA :
    item.asignado_a === 'pipe'     ? COLOR_PIPE     :
    colores.borde

  const badgeBg =
    item.asignado_a ? `${badgeColor}22` : colores.superficieAlt

  return (
    <View style={s.wrapper}>
      {/* Panel izquierdo: Princesa (visible al deslizar DERECHA) */}
      <Animated.View style={[s.accionIzq, { opacity: pipeOpacity, backgroundColor: COLOR_PRINCESA }]}>
        <Text style={s.accionEmoji}>👑</Text>
        <Text style={s.accionLabel}>{item.asignado_a === 'princesa' ? 'Quitar' : 'Princesa'}</Text>
      </Animated.View>

      {/* Panel derecho: Pipe (visible al deslizar IZQUIERDA) */}
      <Animated.View style={[s.accionDer, { opacity: princesaOpacity, backgroundColor: COLOR_PIPE }]}>
        <Text style={s.accionEmoji}>🧔</Text>
        <Text style={s.accionLabel}>{item.asignado_a === 'pipe' ? 'Quitar' : 'Pipe'}</Text>
      </Animated.View>

      {/* Card deslizable */}
      <Animated.View
        style={[s.card, { transform: [{ translateX }] }]}
        {...panResponder.panHandlers}
      >
        {/* Checkbox comprado */}
        <TouchableOpacity
          style={[s.checkbox, item.comprado && s.checkboxActivo]}
          onPress={() => onToggleComprado(item.id)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          activeOpacity={0.7}
        >
          {item.comprado && <Text style={s.checkmark}>✓</Text>}
        </TouchableOpacity>

        {/* Nombre + detalle */}
        <View style={s.info}>
          <Text
            style={[s.nombre, item.comprado && s.nombreComprado]}
            numberOfLines={1}
          >
            {item.nombre}
          </Text>
          <Text style={s.detalle} numberOfLines={1}>
            {item.cantidad}{item.unidad ? ` ${item.unidad}` : ''}
          </Text>
        </View>

        {/* Badge de asignación */}
        <View style={[s.badge, { backgroundColor: badgeBg, borderColor: badgeColor }]}>
          {asignadoEmoji ? (
            <Text
              style={[s.badgeTexto, { color: badgeColor }]}
              numberOfLines={1}
            >
              {`${asignadoEmoji} ${asignadoLabel}`}
            </Text>
          ) : (
            <Text
              style={[s.badgeTexto, { color: colores.textoSecundario }]}
              numberOfLines={1}
            >
              Sin asignar
            </Text>
          )}
        </View>

        {/* Acciones */}
        <View style={s.acciones}>
          <TouchableOpacity
            onPress={() => onEditar(item)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Text style={[s.accionIcono, { transform: [{ scaleX: -1 }] }]}>✏️</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onEliminar(item.id)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Text style={s.accionIcono}>🗑️</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    wrapper: {
      position:     'relative',
      marginBottom: ESPACIADO.xs,
      borderRadius: RADIO.lg,
      overflow:     'hidden',
    },

    accionIzq: {
      position:        'absolute',
      left:            0, top: 0, bottom: 0,
      width:           REVEAL_WIDTH,
      backgroundColor: COLOR_PIPE,
      alignItems:      'center',
      justifyContent:  'center',
      borderRadius:    RADIO.lg,
    },
    accionDer: {
      position:        'absolute',
      right:           0, top: 0, bottom: 0,
      width:           REVEAL_WIDTH,
      backgroundColor: COLOR_PRINCESA,
      alignItems:      'center',
      justifyContent:  'center',
      borderRadius:    RADIO.lg,
    },
    accionEmoji: { fontSize: 22, textAlign: 'center' },
    accionLabel: {
      fontSize:   FUENTE.xs,
      color:      '#fff',
      fontWeight: '700',
      marginTop:  3,
      textAlign:  'center',
    },

    card: {
      flexDirection:   'row',
      alignItems:      'center',
      backgroundColor: c.superficie,
      borderRadius:    RADIO.lg,
      padding:         ESPACIADO.sm,
      gap:             ESPACIADO.sm,
    },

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
    detalle: { fontSize: FUENTE.xs, color: c.textoSecundario },

    badge: {
      paddingHorizontal: 7,
      paddingVertical:   3,
      borderRadius:      RADIO.full,
      borderWidth:       1,
      flexShrink:        0,
    },
    badgeTexto: {
      fontSize:   FUENTE.xs,
      fontWeight: '600',
    },

    acciones:    { flexDirection: 'row', gap: ESPACIADO.sm, flexShrink: 0 },
    accionIcono: { fontSize: 18 },
  })
}
