import { View, Text, StyleSheet } from 'react-native'
import type { Level } from '../../domain/types'
import { LEVEL_LABELS, LEVEL_ACCENT, HEART_BY_LEVEL } from '../../domain/constants'

interface Props {
  score:        number
  hearts:       number
  currentLevel: Level
}

export function HUD({ score, hearts, currentLevel }: Props) {
  const accent    = LEVEL_ACCENT[currentLevel]
  const heartEmoji = HEART_BY_LEVEL[currentLevel].emoji

  return (
    <View style={styles.root} pointerEvents="none">
      {/* Score top-left */}
      <View style={styles.scoreBox}>
        <Text style={[styles.scoreValue, { color: accent }]}>{score}</Text>
        <Text style={styles.scoreLabel}>pts</Text>
      </View>

      {/* Hearts top-right */}
      <View style={styles.heartsBox}>
        <Text style={styles.heartEmoji}>{heartEmoji}</Text>
        <Text style={[styles.heartCount, { color: accent }]}>{hearts}</Text>
      </View>

      {/* Level badge bottom-center */}
      <View style={[styles.levelBadge, { borderColor: accent }]}>
        <Text style={[styles.levelText, { color: accent }]}>
          {LEVEL_LABELS[currentLevel]}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
  },
  scoreBox: {
    position:       'absolute',
    top:            52,
    left:           16,
    flexDirection:  'row',
    alignItems:     'baseline',
    gap:            4,
  },
  scoreValue: {
    fontSize:   32,
    fontWeight: 'bold',
  },
  scoreLabel: {
    fontSize: 14,
    color:    'rgba(255,255,255,0.4)',
  },
  heartsBox: {
    position:       'absolute',
    top:            52,
    right:          16,
    flexDirection:  'row',
    alignItems:     'center',
    gap:            6,
  },
  heartEmoji: { fontSize: 22 },
  heartCount: { fontSize: 26, fontWeight: 'bold' },
  levelBadge: {
    position:          'absolute',
    bottom:            40,
    alignSelf:         'center',
    left:              0,
    right:             0,
    alignItems:        'center',
    borderTopWidth:    1,
    paddingVertical:   4,
  },
  levelText: {
    fontSize:   12,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
})
