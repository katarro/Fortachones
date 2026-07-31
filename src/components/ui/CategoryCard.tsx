import { useMemo } from 'react'
import { TouchableOpacity, View, Text, StyleSheet } from 'react-native'
import { useThemeStore, type Colores } from '../../features/theme/themeStore'
import { FUENTE, ESPACIADO, RADIO, COLORES_ESTADO } from '../../lib/constants'
import type { CategoriaDocumento, CategoriaId } from '../../types'

const EMOJIS_CATEGORIA: Record<CategoriaId, string> = {
  ggcc:     '🏢',
  arriendo: '🏠',
  luz:      '⚡',
  agua:     '💧',
  gas:      '🔥',
  internet: '📶',
}

interface PropsTarjetaCategoria {
  item: CategoriaDocumento
  onPress: () => void
}

export function CategoryCard({ item, onPress }: PropsTarjetaCategoria) {
  const { colores } = useThemeStore()
  const estilos = useMemo(() => crearEstilos(colores), [colores])

  const { categoria, documento } = item
  const estado      = documento?.estado ?? 'pendiente'
  const colorEstado = COLORES_ESTADO[estado]
  const esPendiente = !documento || estado === 'pendiente'
  const tieneDocumento = !esPendiente

  const colorDot = tieneDocumento ? COLORES_ESTADO.subido : COLORES_ESTADO.pendiente

  const etiquetaEstado = esPendiente
    ? '⏳ Pendiente'
    : estado === 'subido'
    ? '✅ Subido'
    : '💳 Pagado'

  return (
    <TouchableOpacity
      style={[estilos.tarjeta, { borderTopColor: categoria.color, borderTopWidth: 3 }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={[estilos.puntoDot, { backgroundColor: colorDot }]} />
      <Text style={estilos.icono}>{EMOJIS_CATEGORIA[categoria.id]}</Text>
      <Text style={estilos.etiqueta}>{categoria.etiqueta}</Text>
      {documento?.monto != null && (
        <Text style={estilos.monto}>${documento.monto.toLocaleString('es-CL')}</Text>
      )}
      <View style={[estilos.badgeEstado, { backgroundColor: `${colorEstado}22` }]}>
        <Text style={[estilos.textoEstado, { color: colorEstado }]}>{etiquetaEstado}</Text>
      </View>
    </TouchableOpacity>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    tarjeta: {
      flex: 1,
      backgroundColor: c.superficie,
      borderRadius: RADIO.lg,
      padding: ESPACIADO.md,
      gap: ESPACIADO.sm,
      minHeight: 130,
      position: 'relative',
    },
    puntoDot: {
      width: 8,
      height: 8,
      borderRadius: RADIO.full,
      position: 'absolute',
      top: ESPACIADO.md,
      right: ESPACIADO.md,
    },
    icono: {
      fontSize: 28,
    },
    etiqueta: {
      fontSize: FUENTE.md,
      fontWeight: '600',
      color: c.textoPrimario,
    },
    monto: {
      fontSize: FUENTE.lg,
      fontWeight: '700',
      color: c.textoPrimario,
    },
    badgeEstado: {
      alignSelf: 'flex-start',
      paddingHorizontal: ESPACIADO.sm,
      paddingVertical: 3,
      borderRadius: RADIO.full,
      marginTop: 'auto',
    },
    textoEstado: {
      fontSize: FUENTE.xs,
      fontWeight: '600',
    },
  })
}
