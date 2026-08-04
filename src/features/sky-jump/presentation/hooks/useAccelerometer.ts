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
      // Amplify before clamping: x≈0.4 at a comfortable tilt → maps to full speed
      tiltRef.current = Math.max(-1, Math.min(1, -x * 2.5))
    })

    return () => {
      sub.remove()
      tiltRef.current = 0
    }
  }, [active])

  return tiltRef
}
