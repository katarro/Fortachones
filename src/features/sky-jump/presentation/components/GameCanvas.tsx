import { useEffect, useCallback, useRef } from 'react'
import {
  View, Text, Pressable, Animated,
  StyleSheet, Platform, GestureResponderEvent,
} from 'react-native'
import { router } from 'expo-router'
import { useAuthStore }      from '../../../../features/auth/authStore'
import { useGameLoop }       from '../hooks/useGameLoop'
import { useAccelerometer }  from '../hooks/useAccelerometer'
import { useSaveResult }     from '../hooks/useSaveResult'
import { useHighScore }      from '../hooks/useHighScore'
import { Character }         from './Character'
import { Platform as PlatformView } from './Platform'
import { Heart }             from './Heart'
import { HUD }               from './HUD'
import { GameOverScreen }    from './GameOverScreen'
import {
  SCREEN_W, SCREEN_H, PLAYER_W, PLAYER_H,
  LEVEL_BACKGROUNDS, LEVEL_ACCENT,
} from '../../domain/constants'

// ─── Web touch-tilt fallback ──────────────────────────────────────────────────

function useWebTilt(tiltRef: React.MutableRefObject<number>, active: boolean) {
  const pressRef = useRef(0)

  const onTouchStart = useCallback((e: GestureResponderEvent) => {
    pressRef.current = e.nativeEvent.pageX < SCREEN_W / 2 ? -1 : 1
    tiltRef.current  = pressRef.current
  }, [tiltRef])

  const onTouchEnd = useCallback(() => {
    pressRef.current = 0
    tiltRef.current  = 0
  }, [tiltRef])

  if (!active || Platform.OS !== 'web') return { onTouchStart: undefined, onTouchEnd: undefined }
  return { onTouchStart, onTouchEnd }
}

// ─── Component ────────────────────────────────────────────────────────────────

export function GameCanvas() {
  const { usuario } = useAuthStore()

  const {
    hud, platforms, heartsOnScreen, finalResult,
    playerXAnim, playerYAnim, cameraAnim,
    startGame, exitGame, removeHeart, tiltRef,
  } = useGameLoop()

  const isPlaying  = hud.phase === 'playing'
  const accelTilt  = useAccelerometer(isPlaying)

  // Connect accelerometer to game loop input
  const rafSyncRef = useRef<number | null>(null)
  useEffect(() => {
    function sync() {
      tiltRef.current = accelTilt.current
      rafSyncRef.current = requestAnimationFrame(sync)
    }
    rafSyncRef.current = requestAnimationFrame(sync)
    return () => { if (rafSyncRef.current) cancelAnimationFrame(rafSyncRef.current) }
  }, [accelTilt, tiltRef])

  const { save, saving, error: saveError } = useSaveResult()
  const { highScore, loading: highLoading, refresh: refreshHighScore } = useHighScore(usuario?.id)

  // Save result when game over fires, then refresh high score once the insert is done
  useEffect(() => {
    if (!finalResult || !usuario?.id) return
    save(usuario.id, finalResult).then(() => refreshHighScore())
  }, [finalResult])

  // Called by Heart after its collect animation finishes — removes it from state
  const handleHeartCollected = useCallback((id: string) => {
    removeHeart(id)
  }, [removeHeart])

  // Web tilt via touch press
  const { onTouchStart, onTouchEnd } = useWebTilt(tiltRef, isPlaying)

  // Background color transitions with level
  const bg = LEVEL_BACKGROUNDS[hud.currentLevel]

  const handleExit = useCallback(() => {
    exitGame()
    router.back()
  }, [exitGame])

  const handlePlayAgain = useCallback(() => {
    startGame()
  }, [startGame])

  return (
    <View
      style={[styles.root, { backgroundColor: bg }]}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/*
        ── World container ─────────────────────────────────────────────────
        translateY = –cameraTop → shifts world so the camera shows the
        correct slice of world-space coordinates.
      */}
      <Animated.View
        style={[styles.world, { transform: [{ translateY: cameraAnim }] }]}
        pointerEvents="none"
      >
        {/* Platforms */}
        {platforms.map(p => (
          <PlatformView key={p.id} platform={p} />
        ))}

        {/* Hearts */}
        {heartsOnScreen.map(h => (
          <Heart key={h.id} heart={h} onCollected={handleHeartCollected} />
        ))}

        {/* Player */}
        <Animated.View
          style={[
            styles.player,
            { transform: [{ translateX: playerXAnim }, { translateY: playerYAnim }] },
          ]}
        >
          <Character hasUmbrella={hud.playerHasUmbrella} />
        </Animated.View>
      </Animated.View>

      {/* ── Top bar ──────────────────────────────────────────────────────── */}
      <View style={styles.topBar} pointerEvents="box-none">
        <Pressable style={styles.exitBtn} onPress={handleExit} hitSlop={12}>
          <Text style={styles.exitBtnText}>✕</Text>
        </Pressable>
      </View>

      {/* ── HUD ──────────────────────────────────────────────────────────── */}
      {isPlaying && (
        <HUD score={hud.score} hearts={hud.hearts} currentLevel={hud.currentLevel} />
      )}

      {/* ── Start screen ─────────────────────────────────────────────────── */}
      {hud.phase === 'ready' && (
        <View style={styles.overlay}>
          <Text style={styles.gameTitle}>Sky Jump</Text>
          <Text style={styles.subtitle}>
            {Platform.OS === 'web'
              ? 'Toca izquierda/derecha para mover'
              : 'Inclina el dispositivo para moverte'}
          </Text>
          <Text style={styles.hint}>
            Salta sobre plataformas{'\n'}y recolecta corazones ❤️
          </Text>
          {usuario && (
            <Text style={styles.userLine}>
              Jugando como{' '}
              <Text style={[styles.userLineAccent, { color: LEVEL_ACCENT.sky }]}>
                {usuario.perfil?.nombre_completo ?? usuario.email}
              </Text>
            </Text>
          )}
          {highScore !== null && highScore > 0 && (
            <Text style={styles.highScoreHint}>🏆 Tu récord: {highScore}</Text>
          )}
          <Pressable style={styles.startBtn} onPress={startGame}>
            <Text style={styles.startBtnText}>¡Saltar!</Text>
          </Pressable>
        </View>
      )}

      {/* ── Game over ────────────────────────────────────────────────────── */}
      {hud.phase === 'gameover' && finalResult && (
        <GameOverScreen
          result={finalResult}
          highScore={highScore}
          highLoading={highLoading}
          saving={saving}
          saveError={saveError}
          onPlayAgain={handlePlayAgain}
          onExit={handleExit}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex:     1,
    overflow: 'hidden',
  },
  world: {
    position: 'absolute',
    width:    SCREEN_W,
    height:   0,           // children use absolute positioning; overflow is visible
    overflow: 'visible',
    top:      0,
    left:     0,
  },
  player: {
    position: 'absolute',
    width:    PLAYER_W,
    height:   PLAYER_H,
    top:      0,
    left:     0,
  },
  topBar: {
    position:          'absolute',
    top:               0,
    left:              0,
    right:             0,
    height:            56,
    flexDirection:     'row',
    alignItems:        'flex-end',
    justifyContent:    'flex-end',
    paddingHorizontal: 16,
    paddingBottom:     8,
    zIndex:            20,
  },
  exitBtn: {
    width:           36,
    height:          36,
    borderRadius:    18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems:      'center',
    justifyContent:  'center',
  },
  exitBtnText: { color: 'rgba(255,255,255,0.7)', fontSize: 16, fontWeight: 'bold' },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(3,0,15,0.90)',
    alignItems:      'center',
    justifyContent:  'center',
    zIndex:          30,
    gap:             14,
    paddingHorizontal: 32,
  },
  gameTitle: {
    color:      '#F1F5F9',
    fontSize:   42,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  subtitle: {
    color:     'rgba(255,255,255,0.55)',
    fontSize:  15,
    textAlign: 'center',
  },
  hint: {
    color:      'rgba(255,255,255,0.4)',
    fontSize:   13,
    textAlign:  'center',
    lineHeight: 20,
  },
  userLine: {
    color:    'rgba(255,255,255,0.35)',
    fontSize: 13,
    marginTop: 4,
  },
  userLineAccent: { fontWeight: '600' },
  highScoreHint: {
    color:    '#FACC15',
    fontSize: 14,
    fontWeight: '600',
  },
  startBtn: {
    backgroundColor:   '#6366F1',
    paddingHorizontal: 56,
    paddingVertical:   18,
    borderRadius:      999,
    marginTop:         12,
  },
  startBtnText: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
})
