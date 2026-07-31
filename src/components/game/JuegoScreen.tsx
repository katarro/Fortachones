import { useState, useEffect, useRef, useCallback } from 'react'
import {
  View, Text, Pressable, Animated,
  Dimensions, StyleSheet,
} from 'react-native'

const { width: W, height: H } = Dimensions.get('window')

const TAMAÑOS  = [28, 42, 56] as const
const EMOJIS   = ['❤️', '💕', '💗', '💖', '💝']
const PUNTOS: Record<number, number> = { 28: 3, 42: 2, 56: 1 }
const VIDAS_MAX = 3

type Corazon = {
  id:          string
  x:           number
  tamaño:      number
  emoji:       string
  puntos:      number
  animY:       Animated.Value
  animOpacity: Animated.Value
  animScale:   Animated.Value
  tocado:      boolean
}

type Props = {
  activo:        boolean
  closeHandlers: Record<string, unknown>
}

export default function JuegoScreen({ activo, closeHandlers }: Props) {
  const [estado, setEstado]     = useState<'inicio' | 'jugando' | 'gameOver'>('inicio')
  const [puntaje, setPuntaje]   = useState(0)
  const [vidas, setVidas]       = useState(VIDAS_MAX)
  const [corazones, setCorazones] = useState<Corazon[]>([])

  const puntajeRef      = useRef(0)
  const vidasRef        = useRef(VIDAS_MAX)
  const jugandoRef      = useRef(false)
  const nextSpawnRef    = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearSpawn = () => {
    if (nextSpawnRef.current) {
      clearTimeout(nextSpawnRef.current)
      nextSpawnRef.current = null
    }
  }

  const spawnCorazon = useCallback(() => {
    if (!jugandoRef.current) return

    const id     = `${Date.now()}_${Math.random().toString(36).slice(2)}`
    const tamaño = TAMAÑOS[Math.floor(Math.random() * TAMAÑOS.length)]
    const emoji  = EMOJIS[Math.floor(Math.random() * EMOJIS.length)]
    const x      = Math.random() * (W - 80) + 40
    const puntos = PUNTOS[tamaño]
    // Small hearts fall faster; speed increases with score
    const base     = tamaño === 28 ? 1800 : tamaño === 42 ? 2400 : 2900
    const duration = Math.max(800, base - puntajeRef.current * 18)

    const animY       = new Animated.Value(-80)
    const animOpacity = new Animated.Value(1)
    const animScale   = new Animated.Value(1)

    const corazon: Corazon = {
      id, x, tamaño, emoji, puntos,
      animY, animOpacity, animScale,
      tocado: false,
    }

    setCorazones(prev => [...prev, corazon])

    Animated.timing(animY, {
      toValue:         H + 80,
      duration,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !corazon.tocado && jugandoRef.current) {
        vidasRef.current -= 1
        setVidas(vidasRef.current)
        if (vidasRef.current <= 0) {
          jugandoRef.current = false
          clearSpawn()
          setEstado('gameOver')
        }
      }
      setCorazones(prev => prev.filter(c => c.id !== id))
    })

    // Schedule next spawn — speed scales with score
    const delay = Math.max(500, 1600 - puntajeRef.current * 14)
    nextSpawnRef.current = setTimeout(spawnCorazon, delay)
  }, [])

  const tocarCorazon = useCallback((corazon: Corazon) => {
    if (corazon.tocado) return
    corazon.tocado = true

    puntajeRef.current += corazon.puntos
    setPuntaje(puntajeRef.current)

    Animated.parallel([
      Animated.timing(corazon.animOpacity, {
        toValue: 0, duration: 300, useNativeDriver: true,
      }),
      Animated.spring(corazon.animScale, {
        toValue: 2.2, friction: 4, useNativeDriver: true,
      }),
    ]).start()
  }, [])

  const iniciarJuego = useCallback(() => {
    clearSpawn()
    jugandoRef.current  = false
    puntajeRef.current  = 0
    vidasRef.current    = VIDAS_MAX
    setPuntaje(0)
    setVidas(VIDAS_MAX)
    setCorazones([])
    setEstado('jugando')

    // Short delay so state flushes before spawning
    setTimeout(() => {
      jugandoRef.current = true
      nextSpawnRef.current = setTimeout(spawnCorazon, 400)
    }, 50)
  }, [spawnCorazon])

  // Pause / resume when the screen enters or leaves view
  useEffect(() => {
    if (!activo && jugandoRef.current) {
      jugandoRef.current = false
      clearSpawn()
    } else if (activo && estado === 'jugando' && !jugandoRef.current) {
      jugandoRef.current = true
      nextSpawnRef.current = setTimeout(spawnCorazon, 400)
    }
  }, [activo, estado, spawnCorazon])

  useEffect(() => () => {
    clearSpawn()
    jugandoRef.current = false
  }, [])

  return (
    <View style={styles.container}>

      {/* Drag handle at top — swiping down closes the game */}
      <View {...closeHandlers} style={styles.handleArea}>
        <View style={styles.handlePill} />
        <Text style={styles.handleHint}>desliza hacia abajo para volver</Text>
      </View>

      {/* Decorative starfield */}
      <View style={styles.starfield} pointerEvents="none">
        {['✨   💫   ⭐   ✨   💫', '  ⭐   ✨   💫   ⭐  ', '💫   ⭐   ✨   💫   ⭐'].map((row, i) => (
          <Text key={i} style={styles.starRow}>{row}</Text>
        ))}
      </View>

      {/* HUD */}
      {estado !== 'inicio' && (
        <View style={styles.hud}>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreEmoji}>⭐</Text>
            <Text style={styles.scoreValue}>{puntaje}</Text>
          </View>
          <View style={styles.vidasRow}>
            {Array.from({ length: VIDAS_MAX }, (_, i) => (
              <Text
                key={i}
                style={[styles.vidaIcon, { opacity: i < vidas ? 1 : 0.18 }]}
              >
                ❤️
              </Text>
            ))}
          </View>
        </View>
      )}

      {/* Falling hearts */}
      {corazones.map(c => (
        <Animated.View
          key={c.id}
          style={[
            styles.corazonWrapper,
            {
              left: c.x - c.tamaño / 2,
              transform: [
                { translateY: c.animY },
                { scale: c.animScale },
              ],
              opacity: c.animOpacity,
            },
          ]}
          pointerEvents={c.tocado ? 'none' : 'box-none'}
        >
          <Pressable onPress={() => tocarCorazon(c)} hitSlop={14}>
            <Text style={{ fontSize: c.tamaño, lineHeight: c.tamaño * 1.3 }}>
              {c.emoji}
            </Text>
          </Pressable>
        </Animated.View>
      ))}

      {/* Ground line */}
      <View style={styles.ground} pointerEvents="none">
        <Text style={styles.groundText}>～～～～～～～～～～～～～</Text>
      </View>

      {/* Start overlay */}
      {estado === 'inicio' && (
        <View style={styles.overlay}>
          <Text style={styles.overlayBigEmoji}>💖</Text>
          <Text style={styles.overlayTitulo}>Atrapa los corazones</Text>
          <Text style={styles.overlaySubtitulo}>
            Toca los corazones antes de que{'\n'}caigan al suelo. ¡Tienes 3 vidas!
          </Text>
          <View style={styles.puntosHint}>
            <Text style={styles.hintRow}>❤️ pequeño = 3 puntos</Text>
            <Text style={styles.hintRow}>❤️ mediano = 2 puntos</Text>
            <Text style={styles.hintRow}>❤️ grande  = 1 punto</Text>
          </View>
          <Pressable style={styles.playBtn} onPress={iniciarJuego}>
            <Text style={styles.playBtnText}>¡Jugar!</Text>
          </Pressable>
        </View>
      )}

      {/* Game over overlay */}
      {estado === 'gameOver' && (
        <View style={styles.overlay}>
          <Text style={styles.overlayBigEmoji}>💔</Text>
          <Text style={styles.overlayTitulo}>¡Juego terminado!</Text>
          <Text style={styles.gameOverScore}>{puntaje}</Text>
          <Text style={styles.gameOverLabel}>puntos ⭐</Text>
          <Pressable style={styles.playBtn} onPress={iniciarJuego}>
            <Text style={styles.playBtnText}>Volver a jugar</Text>
          </Pressable>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex:           1,
    backgroundColor: '#0D0A1A',
    overflow:       'hidden',
  },
  handleArea: {
    height:         44,
    alignItems:     'center',
    justifyContent: 'center',
    zIndex:         20,
  },
  handlePill: {
    width:           40,
    height:          5,
    borderRadius:    99,
    backgroundColor: 'rgba(255,255,255,0.28)',
    marginBottom:    4,
  },
  handleHint: {
    color:    'rgba(255,255,255,0.3)',
    fontSize: 11,
  },
  starfield: {
    position: 'absolute',
    top:      100,
    left:     0,
    right:    0,
  },
  starRow: {
    color:        'rgba(255,255,255,0.05)',
    fontSize:     18,
    textAlign:    'center',
    marginBottom: 40,
  },
  hud: {
    flexDirection:   'row',
    justifyContent:  'space-between',
    alignItems:      'center',
    paddingHorizontal: 20,
    paddingTop:      4,
    height:          52,
    zIndex:          10,
  },
  scoreBox: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           6,
  },
  scoreEmoji: { fontSize: 22 },
  scoreValue: {
    color:      '#FFD700',
    fontSize:   30,
    fontWeight: 'bold',
    minWidth:   40,
  },
  vidasRow:  { flexDirection: 'row', gap: 4 },
  vidaIcon:  { fontSize: 24 },
  corazonWrapper: {
    position: 'absolute',
    top:      0,
  },
  ground: {
    position: 'absolute',
    bottom:   0,
    left:     0,
    right:    0,
    height:   30,
    alignItems:     'center',
    justifyContent: 'center',
  },
  groundText: {
    color:    'rgba(99, 102, 241, 0.35)',
    fontSize: 14,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(13, 10, 26, 0.93)',
    alignItems:      'center',
    justifyContent:  'center',
    zIndex:          30,
    padding:         32,
    gap:             12,
  },
  overlayBigEmoji: { fontSize: 72, marginBottom: 4 },
  overlayTitulo: {
    color:       '#F1F5F9',
    fontSize:    26,
    fontWeight:  'bold',
    textAlign:   'center',
  },
  overlaySubtitulo: {
    color:      '#94A3B8',
    fontSize:   15,
    textAlign:  'center',
    lineHeight: 22,
  },
  puntosHint: {
    marginTop:       8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius:    12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    gap:             6,
  },
  hintRow: {
    color:    '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
  },
  gameOverScore: {
    color:      '#FFD700',
    fontSize:   64,
    fontWeight: 'bold',
    lineHeight: 70,
  },
  gameOverLabel: {
    color:    '#94A3B8',
    fontSize: 16,
  },
  playBtn: {
    backgroundColor:   '#6366F1',
    paddingHorizontal: 48,
    paddingVertical:   16,
    borderRadius:      999,
    marginTop:         8,
  },
  playBtnText: {
    color:      '#FFF',
    fontSize:   18,
    fontWeight: 'bold',
  },
})
