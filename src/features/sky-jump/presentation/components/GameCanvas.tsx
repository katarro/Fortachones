import { useEffect, useCallback, useRef, useState } from 'react'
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
import { useGameMusic }      from '../hooks/useGameMusic'
import { useMultiplayer }    from '../hooks/useMultiplayer'
import { Character }         from './Character'
import { Platform as PlatformView } from './Platform'
import { Heart }             from './Heart'
import { HUD }               from './HUD'
import { GameOverScreen }    from './GameOverScreen'
import { WaitingRoom }       from './WaitingRoom'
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
  const [gameMode, setGameMode] = useState<'solo' | 'duo'>('solo')

  const {
    hud, platforms, heartsOnScreen, finalResult,
    playerXAnim, playerYAnim, cameraAnim,
    startGame, exitGame, removeHeart, tiltRef, playerPosRef,
  } = useGameLoop()

  const isPlaying = hud.phase === 'playing'
  const accelTilt = useAccelerometer(isPlaying)

  // Music — starts when playing, stops on pause/gameover/exit
  useGameMusic(isPlaying)

  // Multiplayer
  const {
    mpState,
    startMatchmaking,
    cancelMatchmaking,
    broadcastScore,
    broadcastPosition,
    broadcastGameOver,
    disconnect: mpDisconnect,
  } = useMultiplayer()

  // Connect accelerometer → game loop tilt input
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

  // Save score when game over
  useEffect(() => {
    if (!finalResult || !usuario?.id) return
    save(usuario.id, finalResult).then(() => refreshHighScore())
  }, [finalResult])

  // In duo mode: broadcast game-over score to opponent
  useEffect(() => {
    if (gameMode === 'duo' && finalResult) {
      broadcastGameOver(finalResult.score)
    }
  }, [finalResult, gameMode])

  // In duo mode: start the game loop once both players are matched
  useEffect(() => {
    if (mpState.status === 'playing' && hud.phase === 'ready') {
      startGame()
    }
  }, [mpState.status])

  // In duo mode: keep opponent's score indicator up to date
  useEffect(() => {
    if (gameMode === 'duo' && isPlaying) {
      broadcastScore(hud.score)
    }
  }, [hud.score, gameMode, isPlaying])

  // In duo mode: broadcast local player position every 150ms
  useEffect(() => {
    if (!isPlaying || gameMode !== 'duo') return
    const timer = setInterval(() => {
      const { x, y } = playerPosRef.current
      broadcastPosition(x, y)
    }, 10)
    return () => clearInterval(timer)
  }, [isPlaying, gameMode, broadcastPosition, playerPosRef])

  const handleHeartCollected = useCallback((id: string) => {
    removeHeart(id)
  }, [removeHeart])

  const { onTouchStart, onTouchEnd } = useWebTilt(tiltRef, isPlaying)

  const bg = LEVEL_BACKGROUNDS[hud.currentLevel]

  const handleExit = useCallback(() => {
    exitGame()
    mpDisconnect()
    setGameMode('solo')
    router.back()
  }, [exitGame, mpDisconnect])

  const handlePlayAgain = useCallback(() => {
    mpDisconnect()
    setGameMode('solo')
    startGame()
  }, [startGame, mpDisconnect])

  const handleSoloStart = useCallback(() => {
    setGameMode('solo')
    startGame()
  }, [startGame])

  const handleDuoStart = useCallback(() => {
    setGameMode('duo')
    startMatchmaking()
  }, [startMatchmaking])

  const handleCancelDuo = useCallback(async () => {
    await cancelMatchmaking()
    setGameMode('solo')
  }, [cancelMatchmaking])

  // Show waiting room when duo matchmaking is in progress
  const showWaiting = gameMode === 'duo' &&
    (mpState.status === 'searching' || mpState.status === 'waiting' || mpState.status === 'matched')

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
        {platforms.map(p => (
          <PlatformView key={p.id} platform={p} />
        ))}

        {heartsOnScreen.map(h => (
          <Heart key={h.id} heart={h} onCollected={handleHeartCollected} />
        ))}

        <Animated.View
          style={[
            styles.player,
            { transform: [{ translateX: playerXAnim }, { translateY: playerYAnim }] },
          ]}
        >
          <Character hasUmbrella={hud.playerHasUmbrella} />
        </Animated.View>

        {/* Opponent character (duo mode) */}
        {gameMode === 'duo' && mpState.opponentX !== null && mpState.opponentY !== null && (
          <View
            style={[
              styles.player,
              {
                left: mpState.opponentX - PLAYER_W / 2,
                top:  mpState.opponentY,
              },
            ]}
          >
            <Character hasUmbrella={false} isOpponent />
          </View>
        )}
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

      {/* ── Opponent score badge (duo) ────────────────────────────────────── */}
      {isPlaying && gameMode === 'duo' && mpState.opponentScore !== null && (
        <View style={styles.opponentBadge}>
          <Text style={styles.opponentBadgeText}>
            {mpState.opponentName ?? 'Rival'}: {mpState.opponentScore}
          </Text>
        </View>
      )}

      {/* ── Start screen ─────────────────────────────────────────────────── */}
      {hud.phase === 'ready' && !showWaiting && (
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

          <Pressable style={styles.startBtn} onPress={handleSoloStart}>
            <Text style={styles.startBtnText}>¡Saltar!</Text>
          </Pressable>

          <Pressable style={styles.duoBtn} onPress={handleDuoStart}>
            <Text style={styles.duoBtnText}>💑 2 Pololos</Text>
          </Pressable>
        </View>
      )}

      {/* ── Waiting room overlay (duo matchmaking) ───────────────────────── */}
      {showWaiting && (
        <WaitingRoom
          opponentName={mpState.status === 'matched' ? mpState.opponentName : null}
          onCancel={handleCancelDuo}
        />
      )}

      {/* ── Game over ────────────────────────────────────────────────────── */}
      {hud.phase === 'gameover' && finalResult && (
        <GameOverScreen
          result={finalResult}
          highScore={highScore}
          highLoading={highLoading}
          saving={saving}
          saveError={saveError}
          opponentName={gameMode === 'duo' ? mpState.opponentName : null}
          opponentFinalScore={
            gameMode === 'duo'
              ? (mpState.opponentFinalScore ?? mpState.opponentScore)
              : null
          }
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
    height:   0,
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
    color:         '#F1F5F9',
    fontSize:      42,
    fontWeight:    'bold',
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
    color:      '#FACC15',
    fontSize:   14,
    fontWeight: '600',
  },
  startBtn: {
    backgroundColor:   '#6366F1',
    paddingHorizontal: 56,
    paddingVertical:   18,
    borderRadius:      999,
    marginTop:         12,
    width:             '100%',
    alignItems:        'center',
  },
  startBtnText: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
  duoBtn: {
    backgroundColor:   '#DB2777',
    paddingHorizontal: 56,
    paddingVertical:   16,
    borderRadius:      999,
    width:             '100%',
    alignItems:        'center',
  },
  duoBtnText: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  opponentBadge: {
    position:          'absolute',
    top:               64,
    left:              12,
    backgroundColor:   'rgba(236,72,153,0.25)',
    borderRadius:      20,
    paddingVertical:   4,
    paddingHorizontal: 12,
    borderWidth:       1,
    borderColor:       'rgba(236,72,153,0.5)',
    zIndex:            25,
  },
  opponentBadgeText: {
    color:      '#FDF2F8',
    fontSize:   12,
    fontWeight: '600',
  },
})
