import { View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native'

interface Props {
  opponentName: string | null   // null = still searching, non-null = matched
  onCancel: () => void
}

export function WaitingRoom({ opponentName, onCancel }: Props) {
  const matched = opponentName !== null

  return (
    <View style={styles.overlay}>
      <Text style={styles.emoji}>{matched ? '💑' : '🔍'}</Text>

      <Text style={styles.title}>
        {matched ? '¡Pareja encontrada!' : 'Buscando pareja...'}
      </Text>

      {matched ? (
        <>
          <Text style={styles.opponentName}>{opponentName}</Text>
          <Text style={styles.hint}>¡El juego comienza en breve! 🚀</Text>
        </>
      ) : (
        <View style={styles.row}>
          <ActivityIndicator color="#EC4899" size="small" />
          <Text style={styles.hint}>Esperando que tu pololo/a se conecte</Text>
        </View>
      )}

      {!matched && (
        <Pressable style={styles.cancelBtn} onPress={onCancel}>
          <Text style={styles.cancelText}>Cancelar</Text>
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(3, 0, 15, 0.96)',
    alignItems:      'center',
    justifyContent:  'center',
    zIndex:          40,
    gap:             18,
    paddingHorizontal: 32,
  },
  emoji:        { fontSize: 72 },
  title:        { color: '#F1F5F9', fontSize: 26, fontWeight: 'bold', textAlign: 'center' },
  opponentName: { color: '#EC4899', fontSize: 22, fontWeight: '700' },
  row:          { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hint:         { color: 'rgba(255,255,255,0.5)', fontSize: 15, textAlign: 'center' },
  cancelBtn: {
    marginTop:         8,
    paddingVertical:   14,
    paddingHorizontal: 48,
    borderRadius:      999,
    borderWidth:       1,
    borderColor:       'rgba(255,255,255,0.2)',
  },
  cancelText: { color: 'rgba(255,255,255,0.7)', fontSize: 16 },
})
