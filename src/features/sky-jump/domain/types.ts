export type PlatformType = 'rock' | 'earth' | 'cloud' | 'airplane' | 'rocket'
export type Level       = 'underground' | 'sky' | 'upper_sky' | 'space' | 'heaven'
export type GamePhase   = 'ready' | 'playing' | 'gameover'

export interface Platform {
  id:          string
  type:        PlatformType
  x:           number   // center x, world coords
  y:           number   // top y,    world coords
  width:       number
  height:      number
  hasSpring:   boolean
  hasUmbrella: boolean
  destroyed:   boolean
  speedX?:     number   // px/s for airplane & rocket
}

export interface Heart {
  id:         string
  x:          number   // center x, world coords
  y:          number   // center y, world coords
  isGolden:   boolean
  collected:  boolean
  pointValue: number
  emoji:      string
  color:      string
}

export interface Player {
  x:             number   // center x
  y:             number   // top y
  vx:            number
  vy:            number
  hasUmbrella:   boolean
  umbrellaTimer: number   // ms remaining
}

export interface GameResult {
  score:    number
  hearts:   number
  maxLevel: Level
}

export interface SkyJumpScore {
  id:         string
  usuario_id: string
  score:      number
  hearts:     number
  max_level:  string
  played_at:  string
}
