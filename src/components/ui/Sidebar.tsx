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
import {
  verificarActualizacion,
  descargarEInstalar,
  type InfoVersion,
} from '../../features/updates/updateService'

const SIDEBAR_WIDTH = 260

type EstadoUpdate =
  | 'idle'
  | 'verificando'
  | 'alDia'
  | 'disponible'
  | 'descargando'
  | 'error'

interface Ruta {
  emoji: string
  label: string
  tab:   number | null
  route?: string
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
  const { bottom } = useSafeAreaInsets()
  const { top }    = useSafeAreaInsets()

  const [mostrado, setMostrado]     = useState(false)
  const [estadoUpdate, setEstadoUpdate] = useState<EstadoUpdate>('idle')
  const [progreso, setProgreso]     = useState(0)
  const [infoUpdate, setInfoUpdate] = useState<InfoVersion | null>(null)
  const [mensajeError, setMensajeError] = useState('')

  const translateX    = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current
  const fondoOpacidad = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (visible) {
      translateX.setValue(-SIDEBAR_WIDTH)
      fondoOpacidad.setValue(0)
      setMostrado(true)
    }
  }, [visible])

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
      setTimeout(() => router.push(ruta.route as '/sky-jump'), 240)
      return
    }
    if (ruta.tab === null) {
      requestJuego()
    } else {
      requestTab(ruta.tab)
    }
  }

  async function handleActualizar() {
    if (estadoUpdate === 'verificando' || estadoUpdate === 'descargando') return

    if (estadoUpdate === 'disponible' && infoUpdate) {
      setEstadoUpdate('descargando')
      setProgreso(0)
      const { error } = await descargarEInstalar(infoUpdate.downloadUrl, setProgreso)
      if (error) {
        setMensajeError(error)
        setEstadoUpdate('error')
      }
      return
    }

    setEstadoUpdate('verificando')
    const resultado = await verificarActualizacion()

    if (resultado.error) {
      setMensajeError(resultado.error)
      setEstadoUpdate('error')
      return
    }

    if (resultado.hayActualizacion && resultado.info) {
      setInfoUpdate(resultado.info)
      setEstadoUpdate('disponible')
    } else {
      setEstadoUpdate('alDia')
      setTimeout(() => setEstadoUpdate('idle'), 3000)
    }
  }

  function renderBotonUpdate() {
    switch (estadoUpdate) {
      case 'verificando':
        return (
          <View style={estilos.updateFila}>
            <Text style={estilos.updateIcono}>⏳</Text>
            <Text style={[estilos.updateTexto, { color: colores.textoSecundario }]}>
              Verificando...
            </Text>
          </View>
        )

      case 'alDia':
        return (
          <View style={estilos.updateFila}>
            <Text style={estilos.updateIcono}>✅</Text>
            <Text style={[estilos.updateTexto, { color: '#4ADE80' }]}>
              ¡Ya tienes la última versión!
            </Text>
          </View>
        )

      case 'disponible':
        return (
          <TouchableOpacity style={estilos.updateFila} onPress={handleActualizar} activeOpacity={0.7}>
            <Text style={estilos.updateIcono}>🆕</Text>
            <View style={{ flex: 1 }}>
              <Text style={[estilos.updateTexto, { color: '#60A5FA' }]}>
                ¡Actualización disponible!
              </Text>
              <Text style={[estilos.updateSubtexto, { color: colores.textoSecundario }]}>
                v{infoUpdate?.version} — Toca para instalar
              </Text>
            </View>
          </TouchableOpacity>
        )

      case 'descargando':
        return (
          <View style={estilos.updateFila}>
            <Text style={estilos.updateIcono}>⬇️</Text>
            <View style={{ flex: 1 }}>
              <Text style={[estilos.updateTexto, { color: '#60A5FA' }]}>
                Descargando... {Math.round(progreso * 100)}%
              </Text>
              <View style={[estilos.barraFondo, { backgroundColor: colores.borde }]}>
                <View style={[estilos.barraRelleno, { width: `${Math.round(progreso * 100)}%` }]} />
              </View>
            </View>
          </View>
        )

      case 'error':
        return (
          <TouchableOpacity style={estilos.updateFila} onPress={() => setEstadoUpdate('idle')} activeOpacity={0.7}>
            <Text style={estilos.updateIcono}>⚠️</Text>
            <View style={{ flex: 1 }}>
              <Text style={[estilos.updateTexto, { color: '#F87171' }]}>
                Error al verificar
              </Text>
              <Text style={[estilos.updateSubtexto, { color: colores.textoSecundario }]} numberOfLines={2}>
                {mensajeError}
              </Text>
            </View>
          </TouchableOpacity>
        )

      default:
        return (
          <TouchableOpacity style={estilos.updateFila} onPress={handleActualizar} activeOpacity={0.7}>
            <Text style={estilos.updateIcono}>⬆️</Text>
            <Text style={[estilos.updateTexto, { color: colores.textoPrimario }]}>
              Actualizar
            </Text>
          </TouchableOpacity>
        )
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
        {/* Cabecera */}
        <View style={estilos.cabecera}>
          <Text style={[estilos.appTitulo, { color: colores.textoPrimario }]}>
            Fortachones 💕
          </Text>
          <TouchableOpacity onPress={fechar} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={{ fontSize: 18, color: colores.textoSecundario }}>✕</Text>
          </TouchableOpacity>
        </View>

        <View style={[estilos.separador, { backgroundColor: colores.borde }]} />

        {/* Rutas */}
        <View style={{ flex: 1 }}>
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
        </View>

        {/* Footer — botón Actualizar */}
        <View
          style={[
            estilos.footer,
            {
              borderTopColor:   colores.borde,
              paddingBottom:    bottom + 16,
              backgroundColor:  colores.superficie,
            },
          ]}
        >
          {renderBotonUpdate()}
        </View>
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

  // Footer
  footer: {
    borderTopWidth:    1,
    paddingTop:        12,
    paddingHorizontal: 20,
  },
  updateFila: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           12,
    paddingVertical: 8,
  },
  updateIcono:  { fontSize: 20 },
  updateTexto:  { fontSize: 14, fontWeight: '600' },
  updateSubtexto: { fontSize: 11, marginTop: 2 },
  barraFondo: {
    height:       4,
    borderRadius: 2,
    marginTop:    6,
    overflow:     'hidden',
  },
  barraRelleno: {
    height:          4,
    borderRadius:    2,
    backgroundColor: '#60A5FA',
  },
})
