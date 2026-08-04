import { useRef, useState, useCallback, useEffect } from 'react'
import { Animated, AppState } from 'react-native'
import type { Platform as PlatformEntity, Heart, Player, GamePhase, Level, GameResult } from '../../domain/types'
import {
  SCREEN_W, SCREEN_H,
  PLAYER_W, PLAYER_H, GRAVITY, JUMP_VELOCITY, SPRING_VELOCITY,
  MAX_VX, ACCEL_SENSITIVITY, MAX_FALL_SPEED, MAX_FALL_SPEED_UMBRELLA, UMBRELLA_DURATION,
  PLATFORM_H, PLATFORM_WIDTHS, AIRPLANE_SPEED, ROCKET_SPEED,
  CAMERA_PLAYER_FRACTION, START_PLATFORM_Y, INITIAL_PLAYER_Y,
  PIXELS_PER_SCORE_POINT, SPRING_SCORE_BONUS,
  LEVEL_THRESHOLDS, LEVEL_ORDER,
  GENERATE_AHEAD_SCREENS, CLEANUP_MARGIN,
  LEVEL_CONFIG, SPRING_PROB, UMBRELLA_PROB,
  HEART_PROB_BY_LEVEL, GOLDEN_HEART_PROB, HEART_BY_LEVEL,
  HEART_OFFSET_ABOVE_PLATFORM,
} from '../../domain/constants'

// ─── Internal mutable state (lives in a ref, never triggers React renders) ────

interface MutableState {
  player:          Player
  platforms:       PlatformEntity[]
  heartsOnScreen:  Heart[]
  phase:           GamePhase
  score:           number
  heightScore:     number
  heartsScore:     number
  hearts:          number
  currentLevel:    Level
  maxLevel:        Level
  maxHeightReached: number  // min world-y reached (most negative = highest point)
  topGeneratedY:   number   // world-y of the topmost generated platform
  cameraTop:       number   // world-y of the top of the visible screen
  hasStarted:      boolean  // true after first real platform jump
}

// ─── Public HUD state (React-driven) ─────────────────────────────────────────

export interface HUDState {
  phase:            GamePhase
  score:            number
  hearts:           number
  currentLevel:     Level
  maxLevel:         Level
  playerHasUmbrella: boolean
}

export interface UseGameLoopReturn {
  hud:            HUDState
  platforms:      PlatformEntity[]
  heartsOnScreen: Heart[]
  finalResult:    GameResult | null
  playerXAnim:    Animated.Value
  playerYAnim:    Animated.Value
  cameraAnim:     Animated.Value  // = –cameraTop, applied as translateY on world container
  startGame:      () => void
  exitGame:       () => void
  removeHeart:    (id: string) => void
  tiltRef:        React.MutableRefObject<number>
  playerPosRef:   React.MutableRefObject<{ x: number; y: number }>
}

// ─── Pure helpers ─────────────────────────────────────────────────────────────

function rnd(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function getLevelFromHeight(hs: number): Level {
  for (let i = LEVEL_ORDER.length - 1; i >= 0; i--) {
    if (hs >= LEVEL_THRESHOLDS[LEVEL_ORDER[i]]) return LEVEL_ORDER[i]
  }
  return 'underground'
}

function choosePlatformType(level: Level): PlatformEntity['type'] {
  const probs = LEVEL_CONFIG[level].typeProbabilities
  let acc = 0
  const r = Math.random()
  for (const [type, prob] of Object.entries(probs) as [PlatformEntity['type'], number][]) {
    acc += prob
    if (r < acc) return type
  }
  return 'rock'
}

function generatePlatform(s: MutableState): void {
  const level  = s.currentLevel
  const cfg    = LEVEL_CONFIG[level]
  const gap    = rnd(cfg.minGap, cfg.maxGap)
  const newY   = s.topGeneratedY - gap
  const type   = choosePlatformType(level)
  const width  = PLATFORM_WIDTHS[type]
  const x      = rnd(width / 2 + 10, SCREEN_W - width / 2 - 10)

  const hasSpring = (
    level !== 'underground' &&
    type  !== 'cloud' &&
    Math.random() < SPRING_PROB
  )
  const hasUmbrella = (
    (level === 'upper_sky' || level === 'space' || level === 'heaven') &&
    !hasSpring &&
    Math.random() < UMBRELLA_PROB
  )

  let speedX: number | undefined
  if (type === 'airplane') speedX = AIRPLANE_SPEED * (Math.random() < 0.5 ? 1 : -1)
  if (type === 'rocket')   speedX = ROCKET_SPEED   * (Math.random() < 0.5 ? 1 : -1)

  const plat: PlatformEntity = {
    id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type, x, y: newY, width, height: PLATFORM_H,
    hasSpring, hasUmbrella, destroyed: false, speedX,
  }
  s.platforms.push(plat)
  s.topGeneratedY = newY

  // Optionally spawn a heart above this platform
  if (Math.random() < HEART_PROB_BY_LEVEL[level]) {
    const isGolden = Math.random() < GOLDEN_HEART_PROB
    const def = HEART_BY_LEVEL[level]
    const heart: Heart = {
      id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x,
      y:          newY - HEART_OFFSET_ABOVE_PLATFORM,
      isGolden,
      collected:  false,
      pointValue: def.points,
      emoji:      isGolden ? '💛' : def.emoji,
      color:      isGolden ? '#FFD700' : def.color,
    }
    s.heartsOnScreen.push(heart)
  }
}

function createInitialState(): MutableState {
  const cameraTop = INITIAL_PLAYER_Y - SCREEN_H * 0.75
  return {
    player: { x: SCREEN_W / 2, y: INITIAL_PLAYER_Y, vx: 0, vy: 0, hasUmbrella: false, umbrellaTimer: 0 },
    platforms:       [],
    heartsOnScreen:  [],
    phase:           'ready',
    score:           0,
    heightScore:     0,
    heartsScore:     0,
    hearts:          0,
    currentLevel:    'underground',
    maxLevel:        'underground',
    maxHeightReached: INITIAL_PLAYER_Y,
    topGeneratedY:   START_PLATFORM_Y,
    cameraTop,
    hasStarted:      false,
  }
}

function populateInitialPlatforms(s: MutableState): void {
  // Wide starting platform so the player has a solid base
  s.platforms.push({
    id: 'start', type: 'rock',
    x: SCREEN_W / 2, y: START_PLATFORM_Y,
    width: 130, height: PLATFORM_H,
    hasSpring: false, hasUmbrella: false, destroyed: false,
  })
  s.topGeneratedY = START_PLATFORM_Y

  const targetY = s.cameraTop - SCREEN_H * GENERATE_AHEAD_SCREENS
  while (s.topGeneratedY > targetY) generatePlatform(s)
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useGameLoop(): UseGameLoopReturn {
  const stateRef    = useRef<MutableState>(createInitialState())
  const rafRef      = useRef<number | null>(null)
  const lastTsRef   = useRef<number>(0)
  const tiltRef     = useRef<number>(0)  // fed externally by useAccelerometer
  const platDirty   = useRef(false)
  const heartDirty  = useRef(false)
  const playerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })

  // Animated values — updated every frame via .setValue() without JS re-renders
  const playerXAnim = useRef(new Animated.Value(0)).current
  const playerYAnim = useRef(new Animated.Value(0)).current
  const cameraAnim  = useRef(new Animated.Value(0)).current

  const [hud, setHud] = useState<HUDState>({
    phase: 'ready', score: 0, hearts: 0,
    currentLevel: 'underground', maxLevel: 'underground', playerHasUmbrella: false,
  })
  const [platforms, setPlatforms]           = useState<PlatformEntity[]>([])
  const [heartsOnScreen, setHeartsOnScreen] = useState<Heart[]>([])
  const [finalResult, setFinalResult]       = useState<GameResult | null>(null)

  // ─── Frame loop ────────────────────────────────────────────────────────────

  const runLoop = useCallback((ts: number) => {
    const dt = Math.min((ts - lastTsRef.current) / 1000, 0.05)
    lastTsRef.current = ts
    const s = stateRef.current
    if (s.phase !== 'playing') { rafRef.current = null; return }

    // ── Input ────────────────────────────────────────────────────────────────
    const targetVX = tiltRef.current * ACCEL_SENSITIVITY
    s.player.vx += (targetVX - s.player.vx) * Math.min(1, dt * 10)
    s.player.vx = Math.max(-MAX_VX, Math.min(MAX_VX, s.player.vx))

    // ── Umbrella countdown ───────────────────────────────────────────────────
    if (s.player.hasUmbrella) {
      s.player.umbrellaTimer -= dt * 1000
      if (s.player.umbrellaTimer <= 0) s.player.hasUmbrella = false
    }

    // ── Physics ──────────────────────────────────────────────────────────────
    const maxFall = s.player.hasUmbrella ? MAX_FALL_SPEED_UMBRELLA : MAX_FALL_SPEED
    s.player.vy = Math.min(s.player.vy + GRAVITY * dt, maxFall)
    s.player.y += s.player.vy * dt
    s.player.x += s.player.vx * dt

    // Screen warp
    if (s.player.x < 0)        s.player.x += SCREEN_W
    else if (s.player.x > SCREEN_W) s.player.x -= SCREEN_W

    // ── Height score ─────────────────────────────────────────────────────────
    if (s.player.y < s.maxHeightReached) {
      s.maxHeightReached = s.player.y
      const hs = Math.floor(Math.abs(s.maxHeightReached) / PIXELS_PER_SCORE_POINT)
      if (hs !== s.heightScore) {
        s.heightScore = hs
        s.score = s.heightScore + s.heartsScore
        const lvl = getLevelFromHeight(hs)
        s.currentLevel = lvl
        if (LEVEL_ORDER.indexOf(lvl) > LEVEL_ORDER.indexOf(s.maxLevel)) s.maxLevel = lvl
      }
    }

    // ── Camera (only moves up) ───────────────────────────────────────────────
    const wantedTop = s.player.y - SCREEN_H * CAMERA_PLAYER_FRACTION
    if (wantedTop < s.cameraTop) s.cameraTop = wantedTop

    // ── Platform collisions ───────────────────────────────────────────────────
    if (s.player.vy > 0) {
      const pBottom  = s.player.y + PLAYER_H
      const pLeft    = s.player.x - PLAYER_W / 2
      const pRight   = s.player.x + PLAYER_W / 2
      const prevBot  = pBottom - s.player.vy * dt

      for (const plat of s.platforms) {
        if (plat.destroyed) continue
        if (pRight  < plat.x - plat.width / 2) continue
        if (pLeft   > plat.x + plat.width / 2) continue
        if (prevBot > plat.y || pBottom < plat.y - 2) continue

        // Land!
        s.player.y  = plat.y - PLAYER_H
        s.player.vy = plat.hasSpring ? -SPRING_VELOCITY : -JUMP_VELOCITY

        if (plat.hasSpring) {
          s.heartsScore += SPRING_SCORE_BONUS
          s.score = s.heightScore + s.heartsScore
          platDirty.current = true
        }
        if (plat.hasUmbrella && !s.player.hasUmbrella) {
          s.player.hasUmbrella    = true
          s.player.umbrellaTimer  = UMBRELLA_DURATION
          platDirty.current = true
        }
        if (plat.type === 'cloud') {
          plat.destroyed = true
          platDirty.current = true
        }
        if (!s.hasStarted) s.hasStarted = true
        break
      }
    }

    // ── Bottom-edge check ────────────────────────────────────────────────────
    const bottomEdge = s.cameraTop + SCREEN_H
    if (s.player.y + PLAYER_H > bottomEdge + 30) {
      if (!s.hasStarted) {
        // Pre-game bounce
        s.player.vy = -JUMP_VELOCITY * 0.85
        s.player.y  = bottomEdge - PLAYER_H
      } else {
        // Game over
        s.phase = 'gameover'
        const result: GameResult = { score: s.score, hearts: s.hearts, maxLevel: s.maxLevel }
        setFinalResult(result)
        setHud(h => ({ ...h, phase: 'gameover' }))
        rafRef.current = null
        return
      }
    }

    // ── Heart collection ─────────────────────────────────────────────────────
    for (const heart of s.heartsOnScreen) {
      if (heart.collected) continue
      const dx = Math.abs(s.player.x - heart.x)
      const dy = Math.abs((s.player.y + PLAYER_H / 2) - heart.y)
      if (dx < PLAYER_W / 2 + 18 && dy < PLAYER_H / 2 + 18) {
        heart.collected = true
        const mult   = heart.isGolden ? 3 : 1
        s.heartsScore += heart.pointValue * mult
        s.score        = s.heightScore + s.heartsScore
        s.hearts++
        if (heart.isGolden) s.player.vy = -SPRING_VELOCITY
        heartDirty.current = true
      }
    }

    // ── Mobile platforms ─────────────────────────────────────────────────────
    for (const plat of s.platforms) {
      if (plat.speedX === undefined) continue
      plat.x += plat.speedX * dt
      const hw = plat.width / 2
      if (plat.x - hw < 0)        { plat.x = hw;           plat.speedX = -plat.speedX }
      if (plat.x + hw > SCREEN_W) { plat.x = SCREEN_W - hw; plat.speedX = -plat.speedX }
      platDirty.current = true
    }

    // ── Generation ───────────────────────────────────────────────────────────
    const targetY = s.cameraTop - SCREEN_H * GENERATE_AHEAD_SCREENS
    while (s.topGeneratedY > targetY) {
      generatePlatform(s)
      platDirty.current  = true
      heartDirty.current = true
    }

    // ── Cleanup ──────────────────────────────────────────────────────────────
    const clip = s.cameraTop + SCREEN_H + CLEANUP_MARGIN
    const pb = s.platforms.length
    s.platforms = s.platforms.filter(p => !p.destroyed && p.y < clip)
    if (s.platforms.length !== pb) platDirty.current = true

    // Collected hearts stay in state so their animation can play out;
    // they are removed via removeHeart() called from the Heart component.
    const hb = s.heartsOnScreen.length
    s.heartsOnScreen = s.heartsOnScreen.filter(h => h.y < clip)
    if (s.heartsOnScreen.length !== hb) heartDirty.current = true

    // ── Sync Animated values (bypasses React reconciler) ─────────────────────
    playerXAnim.setValue(s.player.x - PLAYER_W / 2)
    playerYAnim.setValue(s.player.y)
    cameraAnim.setValue(-s.cameraTop)
    playerPosRef.current = { x: s.player.x, y: s.player.y }

    // ── Sync React state ─────────────────────────────────────────────────────
    setHud({
      phase: s.phase, score: s.score, hearts: s.hearts,
      currentLevel: s.currentLevel, maxLevel: s.maxLevel,
      playerHasUmbrella: s.player.hasUmbrella,
    })
    if (platDirty.current)  { setPlatforms([...s.platforms]);          platDirty.current  = false }
    if (heartDirty.current) { setHeartsOnScreen([...s.heartsOnScreen]); heartDirty.current = false }

    rafRef.current = requestAnimationFrame(runLoop)
  }, [])

  // ─── Controls ─────────────────────────────────────────────────────────────

  const startGame = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null }

    const fresh = createInitialState()
    fresh.phase = 'playing'
    populateInitialPlatforms(fresh)
    stateRef.current = fresh

    playerXAnim.setValue(fresh.player.x - PLAYER_W / 2)
    playerYAnim.setValue(fresh.player.y)
    cameraAnim.setValue(-fresh.cameraTop)

    setHud({ phase: 'playing', score: 0, hearts: 0, currentLevel: 'underground', maxLevel: 'underground', playerHasUmbrella: false })
    setPlatforms([...fresh.platforms])
    setHeartsOnScreen([...fresh.heartsOnScreen])
    setFinalResult(null)
    platDirty.current  = false
    heartDirty.current = false

    lastTsRef.current = performance.now()
    rafRef.current = requestAnimationFrame(runLoop)
  }, [runLoop])

  const exitGame = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
    stateRef.current = createInitialState()
    setHud({ phase: 'ready', score: 0, hearts: 0, currentLevel: 'underground', maxLevel: 'underground', playerHasUmbrella: false })
    setPlatforms([])
    setHeartsOnScreen([])
    setFinalResult(null)
  }, [])

  // Called by Heart component after its collect animation finishes
  const removeHeart = useCallback((id: string) => {
    stateRef.current.heartsOnScreen = stateRef.current.heartsOnScreen.filter(h => h.id !== id)
    setHeartsOnScreen(prev => prev.filter(h => h.id !== id))
  }, [])

  // ─── Pause when app goes to background ────────────────────────────────────

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active' && stateRef.current.phase === 'playing') {
        if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
        stateRef.current.phase = 'gameover'
        const r = stateRef.current
        setFinalResult({ score: r.score, hearts: r.hearts, maxLevel: r.maxLevel })
        setHud(h => ({ ...h, phase: 'gameover' }))
      }
    })
    return () => {
      sub.remove()
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  return { hud, platforms, heartsOnScreen, finalResult, playerXAnim, playerYAnim, cameraAnim, startGame, exitGame, removeHeart, tiltRef, playerPosRef }
}
