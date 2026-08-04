import { View, Text, StyleSheet } from 'react-native'
import type { Platform as PlatformEntity } from '../../domain/types'
import { PLATFORM_COLORS } from '../../domain/constants'

interface Props {
  platform: PlatformEntity
}

export function Platform({ platform }: Props) {
  const { top, body } = PLATFORM_COLORS[platform.type]

  return (
    <View
      style={[
        styles.root,
        {
          left:   platform.x - platform.width / 2,
          top:    platform.y,
          width:  platform.width,
          height: platform.height,
        },
      ]}
    >
      {/* Top surface */}
      <View style={[styles.surface, { backgroundColor: top }]} />
      {/* Body */}
      <View style={[styles.body, { backgroundColor: body, flex: 1 }]} />

      {/* Spring indicator */}
      {platform.hasSpring && (
        <Text style={styles.spring}>🌀</Text>
      )}

      {/* Umbrella indicator */}
      {platform.hasUmbrella && (
        <Text style={styles.umbrella}>☂️</Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    overflow: 'visible',
  },
  surface: {
    height:       5,
    borderRadius: 3,
  },
  body: {
    borderRadius: 2,
  },
  spring: {
    position:  'absolute',
    fontSize:  16,
    bottom:    14,
    left:      '50%',
    transform: [{ translateX: -10 }],
  },
  umbrella: {
    position:  'absolute',
    fontSize:  16,
    bottom:    14,
    left:      '50%',
    transform: [{ translateX: -10 }],
  },
})
