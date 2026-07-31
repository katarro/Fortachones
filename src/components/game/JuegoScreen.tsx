import { useState, useEffect, useRef, useCallback } from 'react'
import {
  View, Text, Pressable, Animated,
  Dimensions, StyleSheet,
} from 'react-native'

const { width: W, height: H } = Dimensions.get('window')

const TAMAÑOS  = [42, 56] as const
const EMOJIS   = ['❤️', '💕', '💗', '💖', '💝']
const PUNTOS: Record<number, number> = { 42: 2, 56: 1 }
const VIDAS_MAX  = 3
const META_PUNTOS = 100

const FUEGOS_EMOJIS = ['🎆', '🎇', '✨', '🌟', '🎉', '⭐', '🎊', '💥', '🌸', '🔥']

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

type Fuego = {
  id:          string
  x:           number
  y:           number
  animX:       Animated.Value
  animY:       Animated.Value
  animOpacity: Animated.Value
  emoji:       string
}

type Estado = 'inicio' | 'jugando' | 'ganaste' | 'gameOver'

type Props = {
  activo:        boolean
  closeHandlers: Record<string, unknown>
  onCerrar:      () => void
}

export default function JuegoScreen({ activo, closeHandlers, onCerrar }: Props) {
  const [estado, setEstado]       = useState<Estado>('inicio')
  const [puntaje, setPuntaje]     = useState(0)
  const [vidas, setVidas]         = useState(VIDAS_MAX)
  const [corazones, setCorazones] = useState<Corazon[]>([])
  const [fuegos, setFuegos]       = useState<Fuego[]>([])
  const [pausado, setPausado]     = useState(false)

  const puntajeRef        = useRef(0)
  const vidasRef          = useRef(VIDAS_MAX)
  const jugandoRef        = useRef(false)
  const nextSpawnRef      = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fuegosIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const fuegosStopRef     = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearSpawn = () => {
    if (nextSpawnRef.current) { clearTimeout(nextSpawnRef.current); nextSpawnRef.current = null }
  }
  const clearFuegos = () => {
    if (fuegosIntervalRef.current) { clearInterval(fuegosIntervalRef.current); fuegosIntervalRef.current = null }
    if (fuegosStopRef.current)     { clearTimeout(fuegosStopRef.current); fuegosStopRef.current = null }
  }

  // ─── Fireworks ─────────────────────────────────────────────────────────────

  const lanzarOla = useCallback(() => {
    const count  = 10
    const nuevos: Fuego[] = Array.from({ length: count }, (_, i) => {
      const id    = `f_${Date.now()}_${i}`
      const x     = Math.random() * W
      const y     = H * 0.25 + Math.random() * H * 0.45
      const animX = new Animated.Value(0)
      const animY = new Animated.Value(0)
      const animOpacity = new Animated.Value(1)
      const emoji = FUEGOS_EMOJIS[Math.floor(Math.random() * FUEGOS_EMOJIS.length)]
      return { id, x, y, animX, animY, animOpacity, emoji }
    })

    nuevos.forEach(f => {
      const dx = (Math.random() - 0.5) * 220
      const dy = -(Math.random() * 180 + 80)
      Animated.parallel([
        Animated.timing(f.animX,       { toValue: dx,  duration: 1100, useNativeDriver: true }),
        Animated.timing(f.animY,       { toValue: dy,  duration: 1100, useNativeDriver: true }),
        Animated.sequence([
          Animated.delay(350),
          Animated.timing(f.animOpacity, { toValue: 0, duration: 750, useNativeDriver: true }),
        ]),
      ]).start(() => setFuegos(prev => prev.filter(p => p.id !== f.id)))
    })

    setFuegos(prev => [...prev, ...nuevos])
  }, [])

  useEffect(() => {
    if (estado !== 'ganaste') return
    lanzarOla()
    fuegosIntervalRef.current = setInterval(lanzarOla, 550)
    fuegosStopRef.current = setTimeout(() => {
      if (fuegosIntervalRef.current) { clearInterval(fuegosIntervalRef.current); fuegosIntervalRef.current = null }
    }, 4500)
    return clearFuegos
  }, [estado, lanzarOla])

  // ─── Game logic ─────────────────────────────────────────────────────────────

  const ganarJuego = useCallback(() => {
    jugandoRef.current = false
    clearSpawn()
    setEstado('ganaste')
  }, [])

  const spawnCorazon = useCallback(() => {
    if (!jugandoRef.current) return

    const id     = `${Date.now()}_${Math.random().toString(36).slice(2)}`
    const tamaño = TAMAÑOS[Math.floor(Math.random() * TAMAÑOS.length)]
    const emoji  = EMOJIS[Math.floor(Math.random() * EMOJIS.length)]
    const x      = Math.random() * (W - 80) + 40
    const puntos = PUNTOS[tamaño]
    const base     = tamaño === 42 ? 3600 : 4350
    const duration = Math.max(1200, base - puntajeRef.current * 18)

    const animY       = new Animated.Value(-80)
    const animOpacity = new Animated.Value(1)
    const animScale   = new Animated.Value(1)

    const corazon: Corazon = { id, x, tamaño, emoji, puntos, animY, animOpacity, animScale, tocado: false }

    setCorazones(prev => [...prev, corazon])

    Animated.timing(animY, { toValue: H + 80, duration, useNativeDriver: false }).start(({ finished }) => {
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

    const delay = Math.max(500, 1600 - puntajeRef.current * 14)
    nextSpawnRef.current = setTimeout(spawnCorazon, delay)
  }, [])

  const tocarCorazon = useCallback((corazon: Corazon) => {
    if (corazon.tocado) return
    corazon.tocado = true

    puntajeRef.current += corazon.puntos
    setPuntaje(puntajeRef.current)

    if (puntajeRef.current >= META_PUNTOS && jugandoRef.current) {
      ganarJuego()
    }

    Animated.parallel([
      Animated.timing(corazon.animOpacity, { toValue: 0, duration: 300, useNativeDriver: false }),
      Animated.spring(corazon.animScale,   { toValue: 2.2, friction: 4, useNativeDriver: false }),
    ]).start()
  }, [ganarJuego])

  const pausarJuego = useCallback(() => {
    jugandoRef.current = false
    clearSpawn()
    setPausado(true)
  }, [])

  const reanudarJuego = useCallback(() => {
    setPausado(false)
    jugandoRef.current = true
    nextSpawnRef.current = setTimeout(spawnCorazon, 300)
  }, [spawnCorazon])

  const salirJuego = useCallback(() => {
    jugandoRef.current = false
    clearSpawn()
    clearFuegos()
    setPausado(false)
    setCorazones([])
    setFuegos([])
    setEstado('inicio')
    onCerrar()
  }, [onCerrar])

  const iniciarJuego = useCallback(() => {
    clearSpawn()
    clearFuegos()
    jugandoRef.current = false
    puntajeRef.current = 0
    vidasRef.current   = VIDAS_MAX
    setPuntaje(0)
    setVidas(VIDAS_MAX)
    setCorazones([])
    setFuegos([])
    setEstado('jugando')
    setTimeout(() => {
      jugandoRef.current = true
      nextSpawnRef.current = setTimeout(spawnCorazon, 400)
    }, 50)
  }, [spawnCorazon])

  useEffect(() => {
    if (!activo && jugandoRef.current) {
      jugandoRef.current = false
      clearSpawn()
    } else if (activo && estado === 'jugando' && !jugandoRef.current && !pausado) {
      jugandoRef.current = true
      nextSpawnRef.current = setTimeout(spawnCorazon, 400)
    }
  }, [activo, estado, pausado, spawnCorazon])

  useEffect(() => () => {
    clearSpawn()
    clearFuegos()
    jugandoRef.current = false
  }, [])

  const mostrarHUD = estado === 'jugando' || estado === 'gameOver' || estado === 'ganaste'

  return (
    <View style={styles.container}>

      {/* Drag handle + exit button */}
      <View style={styles.handleArea}>
        <View {...closeHandlers} style={styles.handleDragZone}>
          <View style={styles.handlePill} />
          <Text style={styles.handleHint}>desliza hacia abajo para volver</Text>
        </View>
        <Pressable style={styles.exitBtn} onPress={salirJuego} hitSlop={10}>
          <Text style={styles.exitBtnText}>✕ Salir</Text>
        </Pressable>
      </View>

      {/* Decorative starfield */}
      <View style={styles.starfield} pointerEvents="none">
        {['✨   💫   ⭐   ✨   💫', '  ⭐   ✨   💫   ⭐  ', '💫   ⭐   ✨   💫   ⭐'].map((row, i) => (
          <Text key={i} style={styles.starRow}>{row}</Text>
        ))}
      </View>

      {/* HUD */}
      {mostrarHUD && (
        <View style={styles.hud}>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreEmoji}>⭐</Text>
            <Text style={styles.scoreValue}>{puntaje}</Text>
            <Text style={styles.scoreMeta}>/ {META_PUNTOS}</Text>
          </View>
          <Pressable
            onPress={estado === 'jugando' ? pausarJuego : undefined}
            style={styles.vidasRow}
            hitSlop={12}
          >
            {Array.from({ length: VIDAS_MAX }, (_, i) => (
              <Text key={i} style={[styles.vidaIcon, { opacity: i < vidas ? 1 : 0.18 }]}>
                ❤️
              </Text>
            ))}
          </Pressable>
        </View>
      )}

      {/* Falling hearts */}
      {corazones.map(c => (
        <Animated.View
          key={c.id}
          style={{
            position: 'absolute',
            left:     c.x - c.tamaño / 2,
            top:      c.animY,
            opacity:  c.animOpacity,
            transform: [{ scale: c.animScale }],
          }}
        >
          <Pressable onPress={() => tocarCorazon(c)} hitSlop={14}>
            <Text style={{ fontSize: c.tamaño, lineHeight: c.tamaño * 1.3 }}>
              {c.emoji}
            </Text>
          </Pressable>
        </Animated.View>
      ))}

      {/* Fireworks */}
      {fuegos.map(f => (
        <Animated.View
          key={f.id}
          pointerEvents="none"
          style={{
            position:  'absolute',
            left:      f.x,
            top:       f.y,
            opacity:   f.animOpacity,
            transform: [{ translateX: f.animX }, { translateY: f.animY }],
          }}
        >
          <Text style={{ fontSize: 26 }}>{f.emoji}</Text>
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
            <Text style={styles.hintRow}>💕 mediano = 2 puntos</Text>
            <Text style={styles.hintRow}>💖 grande  = 1 punto</Text>
            <Text style={[styles.hintRow, { color: '#FFD700', marginTop: 4 }]}>
              🏆 meta: {META_PUNTOS} puntos
            </Text>
          </View>
          <Pressable style={styles.playBtn} onPress={iniciarJuego}>
            <Text style={styles.playBtnText}>¡Jugar!</Text>
          </Pressable>
        </View>
      )}

      {/* Pause modal */}
      {pausado && (
        <View style={styles.overlay}>
          <Text style={styles.overlayBigEmoji}>⏸️</Text>
          <Text style={styles.overlayTitulo}>Juego pausado</Text>
          <Text style={styles.overlaySubtitulo}>¿Quieres salir del juego?</Text>
          <Pressable style={styles.playBtn} onPress={reanudarJuego}>
            <Text style={styles.playBtnText}>Continuar</Text>
          </Pressable>
          <Pressable style={styles.salirModalBtn} onPress={salirJuego}>
            <Text style={styles.salirModalBtnText}>Salir al inicio</Text>
          </Pressable>
        </View>
      )}

      {/* You win overlay */}
      {estado === 'ganaste' && (
        <View style={[styles.overlay, { backgroundColor: 'rgba(13, 10, 26, 0.88)' }]}>
          <Text style={{ fontSize: 80 }}>🏆</Text>
          <Text style={styles.overlayTitulo}>¡Ganaste!</Text>
          <Text style={styles.gameOverScore}>{puntaje}</Text>
          <Text style={styles.gameOverLabel}>puntos ⭐</Text>
          <Text style={styles.overlaySubtitulo}>¡Eres un campeón de los corazones!</Text>
          <Pressable style={styles.playBtn} onPress={iniciarJuego}>
            <Text style={styles.playBtnText}>Jugar de nuevo</Text>
          </Pressable>
          <Pressable style={styles.salirModalBtn} onPress={salirJuego}>
            <Text style={styles.salirModalBtnText}>Salir al inicio</Text>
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
    flex:            1,
    backgroundColor: '#0D0A1A',
    overflow:        'hidden',
  },
  handleArea: {
    flexDirection:     'row',
    alignItems:        'center',
    height:            48,
    paddingHorizontal: 16,
    zIndex:            20,
  },
  handleDragZone: {
    flex:           1,
    alignItems:     'center',
    justifyContent: 'center',
  },
  handlePill: {
    width:           40,
    height:          5,
    borderRadius:    99,
    backgroundColor: 'rgba(255,255,255,0.28)',
    marginBottom:    3,
  },
  handleHint: {
    color:    'rgba(255,255,255,0.3)',
    fontSize: 10,
  },
  exitBtn: {
    paddingHorizontal: 12,
    paddingVertical:   6,
    borderRadius:      99,
    backgroundColor:   'rgba(255,255,255,0.1)',
  },
  exitBtnText: {
    color:      'rgba(255,255,255,0.6)',
    fontSize:   13,
    fontWeight: '500',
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
    flexDirection:     'row',
    justifyContent:    'space-between',
    alignItems:        'center',
    paddingHorizontal: 20,
    paddingTop:        4,
    height:            52,
    zIndex:            10,
  },
  scoreBox: {
    flexDirection: 'row',
    alignItems:    'baseline',
    gap:           4,
  },
  scoreEmoji: { fontSize: 22 },
  scoreValue: {
    color:      '#FFD700',
    fontSize:   30,
    fontWeight: 'bold',
    minWidth:   36,
  },
  scoreMeta: {
    color:    'rgba(255,215,0,0.4)',
    fontSize: 14,
    fontWeight: '500',
  },
  vidasRow: { flexDirection: 'row', gap: 4 },
  vidaIcon: { fontSize: 24 },
  ground: {
    position:       'absolute',
    bottom:         0,
    left:           0,
    right:          0,
    height:         30,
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
  overlayBigEmoji:  { fontSize: 72, marginBottom: 4 },
  overlayTitulo: {
    color:      '#F1F5F9',
    fontSize:   26,
    fontWeight: 'bold',
    textAlign:  'center',
  },
  overlaySubtitulo: {
    color:      '#94A3B8',
    fontSize:   15,
    textAlign:  'center',
    lineHeight: 22,
  },
  puntosHint: {
    marginTop:         8,
    backgroundColor:   'rgba(255,255,255,0.06)',
    borderRadius:      12,
    paddingVertical:   12,
    paddingHorizontal: 24,
    gap:               6,
  },
  hintRow: {
    color:     '#94A3B8',
    fontSize:  13,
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
  salirModalBtn: {
    paddingHorizontal: 48,
    paddingVertical:   14,
    borderRadius:      999,
    borderWidth:       1,
    borderColor:       'rgba(255,255,255,0.2)',
    marginTop:         4,
  },
  salirModalBtnText: {
    color:      'rgba(255,255,255,0.7)',
    fontSize:   16,
    fontWeight: '500',
    textAlign:  'center',
  },
})
