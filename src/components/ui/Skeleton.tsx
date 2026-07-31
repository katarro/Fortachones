import { useEffect, useRef } from 'react'
import { Animated, ViewStyle } from 'react-native'
import { useThemeStore } from '../../features/theme/themeStore'

export function Skeleton({
  width = '100%' as number | string,
  height = 20,
  borderRadius = 8,
  style,
}: {
  width?: number | string
  height?: number
  borderRadius?: number
  style?: ViewStyle
}) {
  const { colores } = useThemeStore()
  const opacity = useRef(new Animated.Value(0.35)).current

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.8, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.35, duration: 750, useNativeDriver: true }),
      ])
    )
    anim.start()
    return () => anim.stop()
  }, [])

  return (
    <Animated.View
      style={[
        { width, height, borderRadius, backgroundColor: colores.superficieAlt, opacity },
        style,
      ]}
    />
  )
}
