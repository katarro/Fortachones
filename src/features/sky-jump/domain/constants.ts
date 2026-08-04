import { Dimensions } from 'react-native'
import type { Level, PlatformType } from './types'

const { width: W, height: H } = Dimensions.get('window')
export const SCREEN_W = W
export const SCREEN_H = H

// ─── Player ──────────────────────────────────────────────────────────────────
export const PLAYER_W              = 34
export const PLAYER_H              = 40
export const JUMP_VELOCITY         = 520   // px/s upward
export const SPRING_VELOCITY       = 920   // px/s upward (spring & golden heart)
export const GRAVITY               = 900   // px/s²
export const MAX_VX                = 360   // px/s
export const ACCEL_SENSITIVITY     = 360   // multiplier on tilt (-1…1) → vx
export const MAX_FALL_SPEED        = 700   // px/s (terminal velocity)
export const MAX_FALL_SPEED_UMBRELLA = 160 // px/s with umbrella
export const UMBRELLA_DURATION     = 4000  // ms

// ─── Starting position ────────────────────────────────────────────────────────
export const START_PLATFORM_Y  = 0           // world y of starting platform top
export const INITIAL_PLAYER_Y  = START_PLATFORM_Y - PLAYER_H  // resting on it

// ─── Platform ─────────────────────────────────────────────────────────────────
export const PLATFORM_H = 14
export const PLATFORM_WIDTHS: Record<PlatformType, number> = {
  rock:     80,
  earth:    75,
  cloud:    90,
  airplane: 100,
  rocket:   80,
}
export const AIRPLANE_SPEED = 90    // px/s
export const ROCKET_SPEED   = 160   // px/s

// ─── Camera ───────────────────────────────────────────────────────────────────
export const CAMERA_PLAYER_FRACTION = 0.4  // player kept in top 40 % of screen

// ─── Score & Levels ───────────────────────────────────────────────────────────
export const PIXELS_PER_SCORE_POINT = 8   // 8 world-px of height = 1 score point
export const SPRING_SCORE_BONUS     = 30

export const LEVEL_THRESHOLDS: Record<Level, number> = {
  underground: 0,
  sky:         50,
  upper_sky:   150,
  space:       300,
  heaven:      500,
}
export const LEVEL_ORDER: Level[] = [
  'underground', 'sky', 'upper_sky', 'space', 'heaven',
]

// ─── Generation ───────────────────────────────────────────────────────────────
export const GENERATE_AHEAD_SCREENS = 2.5  // screens above viewport
export const CLEANUP_MARGIN         = 250  // px below visible area

export interface LevelConfig {
  minGap: number
  maxGap: number
  typeProbabilities: Record<PlatformType, number>  // must sum to 1
}

export const LEVEL_CONFIG: Record<Level, LevelConfig> = {
  underground: {
    minGap: 70, maxGap: 110,
    typeProbabilities: { rock: 1,    earth: 0,    cloud: 0,    airplane: 0,    rocket: 0    },
  },
  sky: {
    minGap: 80, maxGap: 130,
    typeProbabilities: { rock: 0,    earth: 0.70, cloud: 0.30, airplane: 0,    rocket: 0    },
  },
  upper_sky: {
    minGap: 90, maxGap: 150,
    typeProbabilities: { rock: 0,    earth: 0.50, cloud: 0.30, airplane: 0.20, rocket: 0    },
  },
  space: {
    minGap: 100, maxGap: 170,
    typeProbabilities: { rock: 0,    earth: 0.35, cloud: 0.30, airplane: 0,    rocket: 0.35 },
  },
  heaven: {
    minGap: 120, maxGap: 190,
    typeProbabilities: { rock: 0,    earth: 0,    cloud: 1,    airplane: 0,    rocket: 0    },
  },
}

export const SPRING_PROB  = 0.08
export const UMBRELLA_PROB = 0.03
export const HEART_PROB_BY_LEVEL: Record<Level, number> = {
  underground: 0.30,
  sky:         0.35,
  upper_sky:   0.35,
  space:       0.35,
  heaven:      0.40,
}
export const GOLDEN_HEART_PROB            = 0.05  // fraction of hearts that are golden
export const HEART_OFFSET_ABOVE_PLATFORM = 55     // px above platform center y

// ─── Heart definitions by level ───────────────────────────────────────────────
export interface HeartDef {
  emoji:  string
  color:  string
  points: number
}

export const HEART_BY_LEVEL: Record<Level, HeartDef> = {
  underground: { emoji: '🤎', color: '#92400E', points: 1  },
  sky:         { emoji: '❤️',  color: '#EF4444', points: 2  },
  upper_sky:   { emoji: '🩷',  color: '#F472B6', points: 3  },
  space:       { emoji: '💜',  color: '#8B5CF6', points: 5  },
  heaven:      { emoji: '💛',  color: '#F59E0B', points: 10 },
}

// ─── Visual theme by level ────────────────────────────────────────────────────
export const LEVEL_BACKGROUNDS: Record<Level, string> = {
  underground: '#1C0F0A',
  sky:         '#0A2040',
  upper_sky:   '#050E2A',
  space:       '#03000F',
  heaven:      '#1A1200',
}

export const LEVEL_LABELS: Record<Level, string> = {
  underground: 'Subterráneo',
  sky:         'Cielo',
  upper_sky:   'Cielo Alto',
  space:       'Espacio',
  heaven:      'Paraíso',
}

export const LEVEL_ACCENT: Record<Level, string> = {
  underground: '#B45309',
  sky:         '#38BDF8',
  upper_sky:   '#818CF8',
  space:       '#A78BFA',
  heaven:      '#FCD34D',
}

// ─── Platform colors by type ──────────────────────────────────────────────────
export const PLATFORM_COLORS: Record<PlatformType, { top: string; body: string }> = {
  rock:     { top: '#78716C', body: '#57534E' },
  earth:    { top: '#4ADE80', body: '#16A34A' },
  cloud:    { top: '#E2E8F0', body: '#94A3B8' },
  airplane: { top: '#60A5FA', body: '#2563EB' },
  rocket:   { top: '#FB923C', body: '#EA580C' },
}
