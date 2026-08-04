import { useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import { Accelerometer } from 'expo-sensors'

/**
 * Returns a stable ref whose `.current` holds the normalized horizontal tilt.
 * -1 = full left, 0 = center, +1 = full right.
 * On web the value stays 0 (game canvas provides touch-based fallback).
 */
export function useAccelerometer(active: boolean): React.MutableRefObject<number> {
  const tiltRef = useRef(0)

  useEffect(() => {
    if (!active || Platform.OS === 'web') {
      tiltRef.current = 0
      return
    }

    Accelerometer.setUpdateInterval(16)  // ~60 fps

    const sub = Accelerometer.addListener(({ x }) => {
      // On portrait Android/iOS: tilt right → positive x
      // We want: tilt right → move right → positive vx
      // So we negate (device x is opposite to expected direction on most devices)
      tiltRef.current = Math.max(-1, Math.min(1, -x))
    })

    return () => {
      sub.remove()
      tiltRef.current = 0
    }
  }, [active])

  return tiltRef
}
