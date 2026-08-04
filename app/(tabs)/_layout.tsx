import { useRef, useState, useEffect, useCallback } from 'react'
import {
  Animated, PanResponder, View, Dimensions,
  StyleSheet, Pressable, Text,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useThemeStore } from '../../src/features/theme/themeStore'
import { useTabNavStore } from '../../src/features/nav/tabNavStore'
import JuegoScreen from '../../src/components/game/JuegoScreen'
import { Sidebar } from '../../src/components/ui/Sidebar'

import HistoryScreen      from './history'
import IndexScreen        from './index'
import ComprasScreen      from './compras-futuras'
import SupermercadoScreen from './supermercado'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')

const SCREENS = [HistoryScreen, IndexScreen, ComprasScreen, SupermercadoScreen]
const INITIAL_INDEX = 1

const TABS = [
  { label: 'Historial', emoji: '💌' },
  { label: 'Inicio',    emoji: '🏡' },
  { label: 'Compras',   emoji: '🛒' },
  { label: 'Super',     emoji: '🥦' },
] as const

export default function TabsLayout() {
  const { colores } = useThemeStore()
  const { bottom }  = useSafeAreaInsets()
  const { requestedTabIndex, clearRequestedTab, requestedJuego, clearRequestedJuego } = useTabNavStore()

  // ─── Horizontal pager state ──────────────────────────────────────────────────
  const [activeIndex, setActiveIndex] = useState(INITIAL_INDEX)
  const activeIndexRef = useRef(INITIAL_INDEX)

  const offsetX    = useRef(new Animated.Value(-INITIAL_INDEX * SCREEN_WIDTH)).current
  const currentX   = useRef(-INITIAL_INDEX * SCREEN_WIDTH)
  const dragStartX = useRef(-INITIAL_INDEX * SCREEN_WIDTH)

  useEffect(() => {
    const id = offsetX.addListener(({ value }) => { currentX.current = value })
    return () => offsetX.removeListener(id)
  }, [])

  const animateTo = useCallback((index: number) => {
    const target = -index * SCREEN_WIDTH
    activeIndexRef.current = index
    setActiveIndex(index)
    Animated.spring(offsetX, {
      toValue:         target,
      useNativeDriver: true,
      tension:         120,
      friction:        14,
    }).start()
  }, [offsetX])

  useEffect(() => {
    if (requestedTabIndex !== null) {
      animateTo(requestedTabIndex)
      clearRequestedTab()
    }
  }, [requestedTabIndex, animateTo, clearRequestedTab])

  // ─── Vertical pager state ────────────────────────────────────────────────────
  const [juegoVisible, setJuegoVisible] = useState(false)
  const verticalIndexRef = useRef(0)

  const offsetY    = useRef(new Animated.Value(0)).current
  const currentY   = useRef(0)
  const dragStartY = useRef(0)

  useEffect(() => {
    const id = offsetY.addListener(({ value }) => { currentY.current = value })
    return () => offsetY.removeListener(id)
  }, [])

  useEffect(() => {
    if (requestedJuego) {
      verticalIndexRef.current = 1
      setJuegoVisible(true)
      Animated.spring(offsetY, {
        toValue:         -SCREEN_HEIGHT,
        useNativeDriver: true,
        tension:         120,
        friction:        14,
      }).start()
      clearRequestedJuego()
    }
  }, [requestedJuego, clearRequestedJuego])

  // índice del tab Supermercado — swipe horizontal deshabilitado en él
  const SUPERMERCADO_INDEX = SCREENS.length - 1

  // ─── Horizontal pan responder ────────────────────────────────────────────────
  const horizontalPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => {
        if (activeIndexRef.current === SUPERMERCADO_INDEX) return false
        return Math.abs(dx) > Math.abs(dy) * 2 && Math.abs(dx) > 10
      },

      onPanResponderGrant: () => {
        offsetX.stopAnimation()
        dragStartX.current = currentX.current
      },

      onPanResponderMove: (_, { dx }) => {
        const raw     = dragStartX.current + dx
        const min     = -(SCREENS.length - 1) * SCREEN_WIDTH
        const clamped = Math.max(min, Math.min(0, raw))
        offsetX.setValue(clamped)
      },

      onPanResponderRelease: (_, { dx, vx }) => {
        const finalX = Math.max(
          -(SCREENS.length - 1) * SCREEN_WIDTH,
          Math.min(0, dragStartX.current + dx),
        )
        let target = Math.round(-finalX / SCREEN_WIDTH)
        target = Math.max(0, Math.min(SCREENS.length - 1, target))

        if (vx < -0.5 && target < SCREENS.length - 1) target++
        if (vx >  0.5 && target > 0)                  target--

        activeIndexRef.current = target
        setActiveIndex(target)
        Animated.spring(offsetX, {
          toValue:         -target * SCREEN_WIDTH,
          useNativeDriver: true,
          tension:         120,
          friction:        14,
        }).start()
      },

      onPanResponderTerminate: () => {
        Animated.spring(offsetX, {
          toValue:         -activeIndexRef.current * SCREEN_WIDTH,
          useNativeDriver: true,
          tension:         120,
          friction:        14,
        }).start()
      },
    })
  ).current

  // ─── Vertical pan responder ──────────────────────────────────────────────────
  const verticalPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        Math.abs(dy) > Math.abs(dx) * 2 && Math.abs(dy) > 15,

      onPanResponderGrant: () => {
        offsetY.stopAnimation()
        dragStartY.current = currentY.current
      },

      onPanResponderMove: (_, { dy }) => {
        const raw     = dragStartY.current + dy
        const clamped = Math.max(-SCREEN_HEIGHT, Math.min(0, raw))
        offsetY.setValue(clamped)
      },

      onPanResponderRelease: (_, { dy, vy }) => {
        const finalY = Math.max(-SCREEN_HEIGHT, Math.min(0, dragStartY.current + dy))
        let target = Math.round(-finalY / SCREEN_HEIGHT)
        target = Math.max(0, Math.min(1, target))

        if (vy < -0.5 && verticalIndexRef.current === 0) target = 1
        if (vy >  0.5 && verticalIndexRef.current === 1) target = 0

        verticalIndexRef.current = target
        setJuegoVisible(target === 1)
        Animated.spring(offsetY, {
          toValue:         -target * SCREEN_HEIGHT,
          useNativeDriver: true,
          tension:         120,
          friction:        14,
        }).start()
      },

      onPanResponderTerminate: () => {
        Animated.spring(offsetY, {
          toValue:         -verticalIndexRef.current * SCREEN_HEIGHT,
          useNativeDriver: true,
          tension:         120,
          friction:        14,
        }).start()
      },
    })
  ).current

  const cerrarJuego = useCallback(() => {
    verticalIndexRef.current = 0
    setJuegoVisible(false)
    Animated.spring(offsetY, {
      toValue:         0,
      useNativeDriver: true,
      tension:         120,
      friction:        14,
    }).start()
  }, [offsetY])

  return (
    <View style={styles.root}>
      <Animated.View
        style={[styles.verticalPager, { transform: [{ translateY: offsetY }] }]}
      >
        {/* ── Page 1: Tabs ────────────────────────────────────────────────────── */}
        <View style={[styles.page, { backgroundColor: colores.fondo }]}>

          {/* Horizontal pager */}
          <View style={styles.pager} {...horizontalPan.panHandlers}>
            <Animated.View
              style={[
                styles.row,
                {
                  width:     SCREEN_WIDTH * SCREENS.length,
                  transform: [{ translateX: offsetX }],
                },
              ]}
            >
              {SCREENS.map((Screen, i) => (
                <View key={i} style={[styles.screen, { backgroundColor: colores.fondo }]}>
                  <Screen />
                </View>
              ))}
            </Animated.View>
          </View>

          {/* Swipe-up handle — dedicated vertical gesture zone */}
          <View
            {...verticalPan.panHandlers}
            style={[styles.swipeHandle, { backgroundColor: colores.superficie }]}
          >
            <View style={[styles.handlePill, { backgroundColor: colores.borde }]} />
            <Text style={[styles.handleLabel, { color: colores.textoSecundario }]}>
              💖  Juego
            </Text>
          </View>

          {/* Tab bar */}
          <View
            style={[
              styles.tabBar,
              {
                backgroundColor: colores.superficie,
                borderTopColor:  colores.borde,
                borderTopWidth:  1,
                height:          60 + bottom,
                paddingBottom:   8 + bottom,
              },
            ]}
          >
            {TABS.map((tab, i) => {
              const active = i === activeIndex
              return (
                <Pressable key={i} style={styles.tabItem} onPress={() => animateTo(i)}>
                  <Text style={{ fontSize: 20, opacity: active ? 1 : 0.5 }}>
                    {tab.emoji}
                  </Text>
                  <Text
                    style={{
                      fontSize:   11,
                      fontWeight: '500',
                      color:      active ? colores.acento : colores.textoSecundario,
                      marginTop:  2,
                    }}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </View>

        {/* ── Page 2: Game ────────────────────────────────────────────────────── */}
        <View
          style={styles.page}
          pointerEvents={juegoVisible ? 'auto' : 'none'}
        >
          <JuegoScreen
            activo={juegoVisible}
            closeHandlers={verticalPan.panHandlers as Record<string, unknown>}
            onCerrar={cerrarJuego}
          />
        </View>
      </Animated.View>

      <Sidebar />
    </View>
  )
}

const styles = StyleSheet.create({
  root:          { flex: 1, overflow: 'hidden' },
  verticalPager: { height: SCREEN_HEIGHT * 2 },
  page:          { height: SCREEN_HEIGHT },
  pager:         { flex: 1, overflow: 'hidden' },
  row:           { flexDirection: 'row', height: '100%' },
  screen:        { width: SCREEN_WIDTH },
  swipeHandle: {
    height:          28,
    alignItems:      'center',
    justifyContent:  'center',
    flexDirection:   'row',
  },
  handlePill: {
    width:        32,
    height:       4,
    borderRadius: 99,
    marginRight:  8,
  },
  handleLabel: {
    fontSize:   12,
    fontWeight: '500',
  },
  tabBar:  { flexDirection: 'row', alignItems: 'center' },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 8 },
})
