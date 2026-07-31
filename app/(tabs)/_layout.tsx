import { useRef, useState, useEffect, useCallback } from 'react'
import {
  Animated, PanResponder, View, Dimensions,
  StyleSheet, Pressable, Text,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useThemeStore } from '../../src/features/theme/themeStore'
import { useTabNavStore } from '../../src/features/nav/tabNavStore'

import HistoryScreen  from './history'
import IndexScreen    from './index'
import ComprasScreen  from './compras-futuras'

const { width: SCREEN_WIDTH } = Dimensions.get('window')

const SCREENS = [HistoryScreen, IndexScreen, ComprasScreen]
const INITIAL_INDEX = 1

const TABS = [
  { label: 'Historial', emoji: '💌' },
  { label: 'Inicio',    emoji: '🏡' },
  { label: 'Compras',   emoji: '🛒' },
] as const

export default function TabsLayout() {
  const { colores } = useThemeStore()
  const { bottom }  = useSafeAreaInsets()
  const { requestedTabIndex, clearRequestedTab } = useTabNavStore()

  const [activeIndex, setActiveIndex] = useState(INITIAL_INDEX)
  const activeIndexRef = useRef(INITIAL_INDEX)

  const offsetX     = useRef(new Animated.Value(-INITIAL_INDEX * SCREEN_WIDTH)).current
  const currentX    = useRef(-INITIAL_INDEX * SCREEN_WIDTH)
  const dragStartX  = useRef(-INITIAL_INDEX * SCREEN_WIDTH)

  // Track animated value for use in gesture handler
  useEffect(() => {
    const id = offsetX.addListener(({ value }) => { currentX.current = value })
    return () => offsetX.removeListener(id)
  }, [])

  const animateTo = useCallback((index: number) => {
    const target = -index * SCREEN_WIDTH
    activeIndexRef.current = index
    setActiveIndex(index)
    Animated.spring(offsetX, {
      toValue:        target,
      useNativeDriver: true,
      tension:        120,
      friction:       14,
    }).start()
  }, [offsetX])

  // Respond to programmatic tab requests (e.g., from history screen)
  useEffect(() => {
    if (requestedTabIndex !== null) {
      animateTo(requestedTabIndex)
      clearRequestedTab()
    }
  }, [requestedTabIndex, animateTo, clearRequestedTab])

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        Math.abs(dx) > Math.abs(dy) * 2 && Math.abs(dx) > 10,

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
        const finalX  = Math.max(
          -(SCREENS.length - 1) * SCREEN_WIDTH,
          Math.min(0, dragStartX.current + dx),
        )
        let target = Math.round(-finalX / SCREEN_WIDTH)
        target = Math.max(0, Math.min(SCREENS.length - 1, target))

        // Velocity nudge: fast flick goes one more step in that direction
        if (vx < -0.5 && target < SCREENS.length - 1) target++
        if (vx >  0.5 && target > 0)                  target--

        activeIndexRef.current = target
        setActiveIndex(target)
        Animated.spring(offsetX, {
          toValue:        -target * SCREEN_WIDTH,
          useNativeDriver: true,
          tension:        120,
          friction:       14,
        }).start()
      },

      onPanResponderTerminate: () => {
        Animated.spring(offsetX, {
          toValue:        -activeIndexRef.current * SCREEN_WIDTH,
          useNativeDriver: true,
          tension:        120,
          friction:       14,
        }).start()
      },
    })
  ).current

  return (
    <View style={styles.root}>
      {/* Pager */}
      <View style={styles.pager} {...panResponder.panHandlers}>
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
  )
}

const styles = StyleSheet.create({
  root:    { flex: 1 },
  pager:   { flex: 1, overflow: 'hidden' },
  row:     { flexDirection: 'row', height: '100%' },
  screen:  { width: SCREEN_WIDTH },
  tabBar:  { flexDirection: 'row', alignItems: 'center' },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 8 },
})
