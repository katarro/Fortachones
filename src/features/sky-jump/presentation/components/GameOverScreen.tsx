import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native'
import type { GameResult, Level } from '../../domain/types'
import { LEVEL_LABELS, LEVEL_ACCENT, HEART_BY_LEVEL } from '../../domain/constants'

interface Props {
  result:              GameResult
  highScore:           number | null
  highLoading:         boolean
  saving:              boolean
  saveError:           string | null
  opponentName?:       string | null
  opponentFinalScore?: number | null
  onPlayAgain:         () => void
  onExit:              () => void
}

const LEVEL_EMOJI: Record<Level, string> = {
  underground: '🪨',
  sky:         '☁️',
  upper_sky:   '✈️',
  space:       '🚀',
  heaven:      '✨',
}

export function GameOverScreen({ result, highScore, highLoading, saving, saveError, opponentName, opponentFinalScore, onPlayAgain, onExit }: Props) {
  const accent     = LEVEL_ACCENT[result.maxLevel]
  const heartEmoji = HEART_BY_LEVEL[result.maxLevel].emoji
  const isNewBest  = highScore !== null && result.score > highScore
  const isDuo      = opponentName != null && opponentFinalScore != null
  const iWon       = isDuo && result.score > opponentFinalScore!

  return (
    <View style={styles.overlay}>
      <Text style={styles.bigEmoji}>💔</Text>
      <Text style={styles.title}>¡Juego terminado!</Text>

      {/* Score */}
      <Text style={[styles.score, { color: accent }]}>{result.score}</Text>
      <Text style={styles.scoreLabel}>puntos</Text>

      {isNewBest && (
        <View style={styles.newBestBadge}>
          <Text style={styles.newBestText}>🏆 ¡Nuevo récord!</Text>
        </View>
      )}

      {/* VS result (duo mode) */}
      {isDuo && (
        <View style={styles.vsRow}>
          <Text style={[styles.vsResult, { color: iWon ? '#4ADE80' : '#EF4444' }]}>
            {iWon ? '🏆 ¡Ganaste!' : '💔 Perdiste'}
          </Text>
          <Text style={styles.vsOpponent}>
            {opponentName}: <Text style={{ color: accent }}>{opponentFinalScore}</Text>
          </Text>
        </View>
      )}

      {/* Stats row */}
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{result.hearts}</Text>
          <Text style={styles.statLabel}>{heartEmoji} corazones</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statValue}>{LEVEL_EMOJI[result.maxLevel]}</Text>
          <Text style={styles.statLabel}>{LEVEL_LABELS[result.maxLevel]}</Text>
        </View>
      </View>

      {/* High score */}
      <View style={styles.highScoreRow}>
        {highLoading ? (
          <ActivityIndicator color="rgba(255,255,255,0.4)" size="small" />
        ) : (
          <Text style={styles.highScoreText}>
            Récord: <Text style={{ color: accent, fontWeight: 'bold' }}>{highScore ?? 0}</Text>
          </Text>
        )}
      </View>

      {saving && (
        <View style={styles.savingRow}>
          <ActivityIndicator color="rgba(255,255,255,0.4)" size="small" />
          <Text style={styles.savingText}>Guardando resultado…</Text>
        </View>
      )}
      {saveError && (
        <Text style={styles.errorText}>No se pudo guardar: {saveError}</Text>
      )}

      {/* Buttons */}
      <Pressable style={[styles.btn, { backgroundColor: accent }]} onPress={onPlayAgain}>
        <Text style={styles.btnText}>Jugar de nuevo</Text>
      </Pressable>

      <Pressable style={styles.btnOutline} onPress={onExit}>
        <Text style={styles.btnOutlineText}>Volver</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(3, 0, 15, 0.94)',
    alignItems:      'center',
    justifyContent:  'center',
    zIndex:          30,
    gap:             10,
    paddingHorizontal: 32,
  },
  bigEmoji:  { fontSize: 64, marginBottom: 4 },
  title: {
    color:      '#F1F5F9',
    fontSize:   26,
    fontWeight: 'bold',
  },
  score: {
    fontSize:   72,
    fontWeight: 'bold',
    lineHeight: 76,
    marginTop:  4,
  },
  scoreLabel: {
    color:    'rgba(255,255,255,0.5)',
    fontSize: 16,
  },
  newBestBadge: {
    backgroundColor: 'rgba(250,204,21,0.18)',
    borderRadius:    20,
    paddingVertical: 6,
    paddingHorizontal: 20,
    borderWidth:     1,
    borderColor:     '#FACC15',
  },
  newBestText: { color: '#FACC15', fontWeight: '700', fontSize: 14 },
  statsRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            24,
    marginVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius:   16,
    paddingVertical: 14,
    paddingHorizontal: 28,
  },
  stat:         { alignItems: 'center', gap: 4 },
  statValue:    { fontSize: 28, color: '#F1F5F9' },
  statLabel:    { fontSize: 12, color: 'rgba(255,255,255,0.5)' },
  statDivider:  { width: 1, height: 36, backgroundColor: 'rgba(255,255,255,0.12)' },
  highScoreRow: { marginTop: 2 },
  highScoreText: { color: 'rgba(255,255,255,0.45)', fontSize: 14 },
  savingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  savingText: { color: 'rgba(255,255,255,0.4)', fontSize: 13 },
  errorText:  { color: '#EF4444', fontSize: 12, textAlign: 'center' },
  btn: {
    width:           '100%',
    paddingVertical: 16,
    borderRadius:    999,
    alignItems:      'center',
    marginTop:       8,
  },
  btnText: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  btnOutline: {
    width:           '100%',
    paddingVertical: 14,
    borderRadius:    999,
    alignItems:      'center',
    borderWidth:     1,
    borderColor:     'rgba(255,255,255,0.2)',
  },
  btnOutlineText: { color: 'rgba(255,255,255,0.7)', fontSize: 16, fontWeight: '500' },
  vsRow: {
    alignItems:      'center',
    gap:             4,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius:    14,
    paddingVertical: 10,
    paddingHorizontal: 24,
    width: '100%',
  },
  vsResult:    { fontSize: 18, fontWeight: 'bold' },
  vsOpponent:  { color: 'rgba(255,255,255,0.55)', fontSize: 14 },
})
