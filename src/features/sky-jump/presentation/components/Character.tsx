import { View, StyleSheet } from 'react-native'
import { PLAYER_W, PLAYER_H } from '../../domain/constants'

interface Props {
  hasUmbrella: boolean
}

export function Character({ hasUmbrella }: Props) {
  return (
    <View style={styles.root}>
      {hasUmbrella && <View style={styles.umbrella} />}
      {/* Head */}
      <View style={styles.head}>
        <View style={styles.eyeL} />
        <View style={styles.eyeR} />
      </View>
      {/* Body */}
      <View style={styles.body} />
      {/* Legs */}
      <View style={styles.legs}>
        <View style={styles.leg} />
        <View style={styles.leg} />
      </View>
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
  head: {
    width:           20,
    height:          20,
    borderRadius:    10,
    backgroundColor: '#FCD34D',
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-around',
    paddingHorizontal: 3,
  },
  eyeL: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#1E293B' },
  eyeR: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#1E293B' },
  body: {
    width:           22,
    height:          14,
    borderRadius:    4,
    backgroundColor: '#6366F1',
    marginTop:       1,
  },
  legs: {
    flexDirection:  'row',
    gap:            4,
    marginTop:      1,
  },
  leg: {
    width:           6,
    height:          7,
    borderRadius:    2,
    backgroundColor: '#4338CA',
  },
})
