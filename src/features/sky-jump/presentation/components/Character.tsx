import { View, Text, StyleSheet } from 'react-native'
import { PLAYER_W, PLAYER_H } from '../../domain/constants'

interface Props {
  hasUmbrella: boolean
  isOpponent?: boolean
}

export function Character({ hasUmbrella, isOpponent = false }: Props) {
  return (
    <View style={styles.root}>
      {hasUmbrella && <View style={styles.umbrella} />}
      <Text style={styles.emoji}>{isOpponent ? '👸' : '👨'}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    width:          PLAYER_W,
    height:         PLAYER_H,
    alignItems:     'center',
    justifyContent: 'flex-end',
  },
  umbrella: {
    position:        'absolute',
    top:             -18,
    width:           38,
    height:          18,
    borderRadius:    19,
    backgroundColor: '#38BDF8',
    borderWidth:     2,
    borderColor:     '#0EA5E9',
  },
  emoji: {
    fontSize:   32,
    lineHeight: PLAYER_H,
    textAlign:  'center',
  },
})
