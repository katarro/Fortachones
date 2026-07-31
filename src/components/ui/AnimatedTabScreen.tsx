import { View, StyleSheet } from 'react-native'
import { useThemeStore } from '../../features/theme/themeStore'

export function AnimatedTabScreen({
  children,
  tabName: _tabName,
}: {
  children: React.ReactNode
  tabName: string
}) {
  const { colores } = useThemeStore()

  return (
    <View style={[styles.container, { backgroundColor: colores.fondo }]}>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
})
