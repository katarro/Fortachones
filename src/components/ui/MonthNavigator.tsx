import { useMemo } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useThemeStore, type Colores } from '../../features/theme/themeStore'
import { FUENTE, ESPACIADO, RADIO } from '../../lib/constants'

interface PropsNavegadorMes {
  etiqueta: string
  onAnterior: () => void
  onSiguiente: () => void
  puedeSiguiente: boolean
}

export function MonthNavigator({
  etiqueta,
  onAnterior,
  onSiguiente,
  puedeSiguiente,
}: PropsNavegadorMes) {
  const { colores } = useThemeStore()
  const estilos = useMemo(() => crearEstilos(colores), [colores])

  return (
    <View style={estilos.contenedor}>
      <TouchableOpacity style={estilos.botonFlecha} onPress={onAnterior} activeOpacity={0.7}>
        <Text style={estilos.flecha}>‹</Text>
      </TouchableOpacity>

      <Text style={estilos.etiqueta}>{etiqueta}</Text>

      <TouchableOpacity
        style={[estilos.botonFlecha, !puedeSiguiente && estilos.flechaDeshabilitada]}
        onPress={onSiguiente}
        disabled={!puedeSiguiente}
        activeOpacity={0.7}
      >
        <Text style={[estilos.flecha, !puedeSiguiente && estilos.textoDeshabilitado]}>›</Text>
      </TouchableOpacity>
    </View>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    contenedor: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: ESPACIADO.lg,
      paddingVertical: ESPACIADO.sm,
    },
    etiqueta: {
      fontSize: FUENTE.lg,
      fontWeight: '600',
      fontStyle: 'italic',
      color: c.textoPrimario,
      textTransform: 'capitalize',
    },
    botonFlecha: {
      width: 36,
      height: 36,
      borderRadius: RADIO.md,
      backgroundColor: c.superficie,
      alignItems: 'center',
      justifyContent: 'center',
    },
    flechaDeshabilitada: { opacity: 0.3 },
    flecha: {
      fontSize: 22,
      color: c.textoPrimario,
      lineHeight: 26,
    },
    textoDeshabilitado: { color: c.textoSecundario },
  })
}
