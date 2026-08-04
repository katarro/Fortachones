import { useState, useRef, useEffect } from 'react'
import {
  View, Text, TouchableOpacity, Animated,
  StyleSheet, Pressable,
} from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useThemeStore } from '../../features/theme/themeStore'
import { useSidebarStore } from '../../features/ui/sidebarStore'
import { useTabNavStore } from '../../features/nav/tabNavStore'

const SIDEBAR_WIDTH = 260

interface Ruta {
  emoji: string
  label: string
  tab:   number | null
  route?: string          // si se define, navega con router.push en vez de tab
}

const RUTAS: Ruta[] = [
  { emoji: '💌', label: 'Historial',       tab: 0 },
  { emoji: '🏡', label: 'Inicio',           tab: 1 },
  { emoji: '🛒', label: 'Lista de compras', tab: 2 },
  { emoji: '🥦', label: 'Supermercado',     tab: 3 },
  { emoji: '💖', label: 'Juego',            tab: null },
  { emoji: '🎮', label: 'Sky Jump',         tab: null, route: '/sky-jump' },
]

export function Sidebar() {
  const { colores } = useThemeStore()
  const { visible, cerrar } = useSidebarStore()
  const { requestTab, requestJuego } = useTabNavStore()
  const { top } = useSafeAreaInsets()

  const [mostrado, setMostrado] = useState(false)
  const translateX     = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current
  const fondoOpacidad  = useRef(new Animated.Value(0)).current

  // Montar componente cuando el store abre el sidebar
  useEffect(() => {
    if (visible) {
      translateX.setValue(-SIDEBAR_WIDTH)
      fondoOpacidad.setValue(0)
      setMostrado(true)
    }
  }, [visible])

  // Animar entrada cuando el componente se monta
  useEffect(() => {
    if (mostrado && visible) {
      Animated.parallel([
        Animated.spring(translateX, {
          toValue: 0, useNativeDriver: true, tension: 100, friction: 14,
        }),
        Animated.timing(fondoOpacidad, {
          toValue: 1, duration: 250, useNativeDriver: true,
        }),
      ]).start()
    }
  }, [mostrado])

  function fechar() {
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: -SIDEBAR_WIDTH, duration: 220, useNativeDriver: true,
      }),
      Animated.timing(fondoOpacidad, {
        toValue: 0, duration: 220, useNativeDriver: true,
      }),
    ]).start(() => {
      setMostrado(false)
      cerrar()
    })
  }

  function handleRuta(ruta: Ruta) {
    fechar()
    if (ruta.route) {
      // Espera que termine la animación de cierre antes de navegar
      setTimeout(() => router.push(ruta.route as '/sky-jump'), 240)
      return
    }
    if (ruta.tab === null) {
      requestJuego()
    } else {
      requestTab(ruta.tab)
    }
  }

  if (!mostrado) return null

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
      <Animated.View style={[estilos.fondo, { opacity: fondoOpacidad }]}>
        <Pressable style={{ flex: 1 }} onPress={fechar} />
      </Animated.View>

      <Animated.View
        style={[
          estilos.panel,
          {
            backgroundColor: colores.superficie,
            paddingTop:       top + 20,
            transform:        [{ translateX }],
          },
        ]}
      >
        <View style={estilos.cabecera}>
          <Text style={[estilos.appTitulo, { color: colores.textoPrimario }]}>
            Fortachones 💕
          </Text>
          <TouchableOpacity onPress={fechar} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={{ fontSize: 18, color: colores.textoSecundario }}>✕</Text>
          </TouchableOpacity>
        </View>

        <View style={[estilos.separador, { backgroundColor: colores.borde }]} />

        {RUTAS.map((ruta, i) => (
          <TouchableOpacity
            key={i}
            style={[estilos.item, { borderBottomColor: colores.borde }]}
            onPress={() => handleRuta(ruta)}
            activeOpacity={0.7}
          >
            <Text style={estilos.emoji}>{ruta.emoji}</Text>
            <Text style={[estilos.etiqueta, { color: colores.textoPrimario }]}>
              {ruta.label}
            </Text>
            <Text style={[estilos.chevron, { color: colores.textoSecundario }]}>›</Text>
          </TouchableOpacity>
        ))}
      </Animated.View>
    </View>
  )
}

const estilos = StyleSheet.create({
  fondo: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  panel: {
    position:      'absolute',
    left:          0,
    top:           0,
    bottom:        0,
    width:         SIDEBAR_WIDTH,
    shadowColor:   '#000',
    shadowOffset:  { width: 4, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius:  12,
    elevation:     12,
  },
  cabecera: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: 20,
    paddingBottom:     16,
  },
  appTitulo: {
    fontSize:   18,
    fontWeight: '700',
    fontStyle:  'italic',
  },
  separador: {
    height:           1,
    marginHorizontal: 20,
    marginBottom:     8,
  },
  item: {
    flexDirection:     'row',
    alignItems:        'center',
    paddingVertical:   14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    gap:               14,
  },
  emoji:    { fontSize: 22 },
  etiqueta: { flex: 1, fontSize: 16, fontWeight: '500' },
  chevron:  { fontSize: 20 },
})
