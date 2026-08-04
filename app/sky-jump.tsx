import { View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { GameCanvas } from '../src/features/sky-jump/presentation/components/GameCanvas'

export default function SkyJumpScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: '#03000F' }}>
      <StatusBar hidden />
      <GameCanvas />
    </View>
  )
}
