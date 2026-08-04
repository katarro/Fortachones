import { useEffect, useRef } from 'react'
import { Animated, StyleSheet } from 'react-native'
import type { Heart as HeartEntity } from '../../domain/types'

interface Props {
  heart: HeartEntity
  onCollected: (id: string) => void
}

export function Heart({ heart, onCollected }: Props) {
  const scale   = useRef(new Animated.Value(1)).current
  const opacity = useRef(new Animated.Value(1)).current

  // Pulse animation for golden hearts
  useEffect(() => {
    if (!heart.isGolden) return
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.3, duration: 400, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1.0, duration: 400, useNativeDriver: true }),
      ])
    )
    pulse.start()
    return () => pulse.stop()
  }, [heart.isGolden])

  // Collect animation
  useEffect(() => {
    if (!heart.collected) return
    Animated.parallel([
      Animated.spring(scale,   { toValue: 2.0, friction: 4, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 350, useNativeDriver: true }),
    ]).start(() => onCollected(heart.id))
  }, [heart.collected])

  return (
    <Animated.Text
      style={[
        styles.text,
        {
          left:      heart.x - 14,
          top:       heart.y - 14,
          opacity,
          transform: [{ scale }],
        },
      ]}
    >
      {heart.emoji}
    </Animated.Text>
  )
}

const styles = StyleSheet.create({
  text: {
    position: 'absolute',
    fontSize: 26,
  },
})
