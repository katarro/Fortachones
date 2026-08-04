import { useEffect, useRef } from 'react'
import { Audio } from 'expo-av'

export function useGameMusic(isPlaying: boolean) {
  const soundRef    = useRef<Audio.Sound | null>(null)
  const isActiveRef = useRef(false)

  useEffect(() => {
    let mounted = true
    let sound: Audio.Sound | null = null

    async function load() {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS:    true,
          staysActiveInBackground: false,
        })
        const { sound: s } = await Audio.Sound.createAsync(
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          require('../../application/song/pou_song.mp3'),
          { isLooping: true, volume: 0.5 }
        )
        if (!mounted) { await s.unloadAsync(); return }
        soundRef.current = s
        sound = s
        // Start immediately if already supposed to be playing
        if (isActiveRef.current) s.playAsync().catch(() => {})
      } catch {}
    }

    load()
    return () => {
      mounted = false
      sound?.unloadAsync().catch(() => {})
      soundRef.current = null
    }
  }, [])

  useEffect(() => {
    const s = soundRef.current
    if (isPlaying && !isActiveRef.current) {
      isActiveRef.current = true
      s?.playAsync().catch(() => {})
    } else if (!isPlaying && isActiveRef.current) {
      isActiveRef.current = false
      s?.stopAsync().catch(() => {})
    }
  }, [isPlaying])
}
