import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, Pressable,
  StyleSheet, RefreshControl, Modal,
  Animated, PanResponder, Dimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AnimatedTabScreen } from '../../src/components/ui/AnimatedTabScreen'
import { Skeleton } from '../../src/components/ui/Skeleton'
import { DocumentoDetalleSheet } from '../../src/components/ui/DocumentoDetalleSheet'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useAuthStore } from '../../src/features/auth/authStore'
import { cerrarSesion } from '../../src/features/auth/authService'
import { useDocumentStore } from '../../src/features/documents/documentStore'
import { obtenerDocumentosMes } from '../../src/features/documents/documentService'
import { CategoryCard } from '../../src/components/ui/CategoryCard'
import { MonthNavigator } from '../../src/components/ui/MonthNavigator'
import { useThemeStore, type Colores } from '../../src/features/theme/themeStore'
import { useSidebarStore } from '../../src/features/ui/sidebarStore'
import { FUENTE, ESPACIADO } from '../../src/lib/constants'
import { insforge } from '../../src/lib/insforge'
import type { CategoriaDocumento, CategoriaId } from '../../src/types'

const { width: ANCHO_PANTALLA, height: ALTURA_PANTALLA } = Dimensions.get('window')
const SHEET_HEIGHT = ALTURA_PANTALLA * 0.82

export default function PantallaDashboard() {
  const { colores } = useThemeStore()
  const { abrir } = useSidebarStore()
  const estilos = useMemo(() => crearEstilos(colores), [colores])

  const usuario       = useAuthStore((s) => s.usuario)
  const cargandoAuth  = useAuthStore((s) => s.cargando)
  const reset         = useAuthStore((s) => s.reset)

  const [mostrarModalSalida, setMostrarModalSalida] = useState(false)

  const GOTAS = 22
  const gotasAnims = useRef(
    Array.from({ length: GOTAS }, () => new Animated.Value(0))
  ).current
  const gotasConfig = useRef(
    Array.from({ length: GOTAS }, () => ({
      x:       Math.random() * ANCHO_PANTALLA,
      h:       12 + Math.random() * 10,
      dur:     650 + Math.random() * 550,
      delay:   Math.random() * 900,
      opacity: 0.4 + Math.random() * 0.4,
    }))
  ).current
  const animsRef = useRef<Animated.CompositeAnimation[]>([])

  useEffect(() => {
    if (mostrarModalSalida) {
      animsRef.current = gotasAnims.map((anim, i) => {
        anim.setValue(0)
        const { dur, delay } = gotasConfig[i]
        const seq = Animated.sequence([
          Animated.delay(delay),
          Animated.loop(
            Animated.sequence([
              Animated.timing(anim, { toValue: 1, duration: dur, useNativeDriver: true }),
              Animated.timing(anim, { toValue: 0, duration: 0,   useNativeDriver: true }),
            ])
          ),
        ])
        seq.start()
        return seq
      })
    } else {
      animsRef.current.forEach((a) => a.stop())
      gotasAnims.forEach((a) => a.setValue(0))
    }
  }, [mostrarModalSalida])

  function handleCerrarSesion() {
    setMostrarModalSalida(true)
  }

  const {
    mesActual, anioActual,
    categoriaDocumentos, cargando, error,
    setCategoriaDocumentos, setCargando, setError,
    irMesAnterior, irMesSiguiente,
  } = useDocumentStore()

  const hogarId = usuario?.perfil?.hogar_id

  const cargarDocumentos = useCallback(async () => {
    if (!hogarId) return
    setCargando(true)
    const { datos, error: errorFetch } = await obtenerDocumentosMes({ hogarId, mes: mesActual, anio: anioActual })
    if (errorFetch || !datos) { setError(errorFetch ?? 'Error al cargar documentos'); return }
    setCategoriaDocumentos(datos)
  }, [hogarId, mesActual, anioActual])

  useEffect(() => { cargarDocumentos() }, [cargarDocumentos])

  // ── Bottom sheet ──────────────────────────────────────────────────────────────
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<CategoriaId | null>(null)
  const [sheetVisible, setSheetVisible] = useState(false)
  const translateYSheet      = useRef(new Animated.Value(SHEET_HEIGHT)).current
  const backdropOpacitySheet = useRef(new Animated.Value(0)).current
  const scrollYSheet         = useRef(0)

  const panResponderSheet = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, { dy }) => scrollYSheet.current <= 0 && dy > 5,
      onPanResponderMove: (_, { dy }) => {
        if (dy > 0) {
          translateYSheet.setValue(dy)
          backdropOpacitySheet.setValue(0.5 * (1 - Math.min(dy / SHEET_HEIGHT, 1)))
        }
      },
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > 120 || vy > 0.8) {
          Animated.parallel([
            Animated.timing(translateYSheet, { toValue: SHEET_HEIGHT, duration: 250, useNativeDriver: true }),
            Animated.timing(backdropOpacitySheet, { toValue: 0, duration: 250, useNativeDriver: true }),
          ]).start(() => {
            setSheetVisible(false)
            translateYSheet.setValue(SHEET_HEIGHT)
          })
        } else {
          Animated.parallel([
            Animated.spring(translateYSheet, { toValue: 0, useNativeDriver: true }),
            Animated.timing(backdropOpacitySheet, { toValue: 0.5, duration: 200, useNativeDriver: true }),
          ]).start()
        }
      },
    })
  ).current

  useEffect(() => {
    if (sheetVisible) {
      Animated.parallel([
        Animated.spring(translateYSheet, { toValue: 0, useNativeDriver: true, tension: 65, friction: 11 }),
        Animated.timing(backdropOpacitySheet, { toValue: 0.5, duration: 300, useNativeDriver: true }),
      ]).start()
    }
  }, [sheetVisible])

  function abrirSheet(item: CategoriaDocumento) {
    translateYSheet.setValue(SHEET_HEIGHT)
    backdropOpacitySheet.setValue(0)
    scrollYSheet.current = 0
    setCategoriaSeleccionada(item.categoria.id)
    setSheetVisible(true)
  }

  function cerrarSheet() {
    Animated.parallel([
      Animated.timing(translateYSheet, { toValue: SHEET_HEIGHT, duration: 250, useNativeDriver: true }),
      Animated.timing(backdropOpacitySheet, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start(() => setSheetVisible(false))
  }

  // ─────────────────────────────────────────────────────────────────────────────

  const subidos = categoriaDocumentos.filter(
    (cd) => cd.documento !== null && cd.documento.estado !== 'pendiente'
  ).length
  const total = categoriaDocumentos.length

  const etiquetaMes = format(new Date(anioActual, mesActual - 1), 'MMMM yyyy', { locale: es })

  const esHoy =
    mesActual === new Date().getMonth() + 1 &&
    anioActual === new Date().getFullYear()

  const primerNombre =
    usuario?.perfil?.nombre_completo?.split(' ')[0] ?? (cargandoAuth ? '' : 'Amor')

  const [textoAmor, setTextoAmor] = useState('Pipe Ama más a Carito ❤️')

  useEffect(() => {
    async function fetchTopScorer() {
      try {
        const { data: scores } = await insforge.database
          .from('sky_jump_scores')
          .select('usuario_id, score')
          .order('score', { ascending: false })
          .limit(1)
        if (!scores || !(scores as any[]).length) return
        const topId = (scores as any[])[0].usuario_id
        const { data: perfiles } = await insforge.database
          .from('perfiles')
          .select('nombre_completo')
          .eq('id', topId)
          .limit(1)
        const nombre: string = (perfiles as any[])?.[0]?.nombre_completo ?? ''
        if (nombre.toLowerCase().includes('princesa')) {
          setTextoAmor('Princesa Ama más a Pipe ❤️')
        } else {
          setTextoAmor('Pipe Ama más a Carito ❤️')
        }
      } catch {}
    }
    fetchTopScorer()
  }, [])


  return (
    <AnimatedTabScreen tabName="index">
    <View style={{ flex: 1 }}>
      <SafeAreaView style={estilos.contenedor}>
        <View style={estilos.encabezado}>
          <View style={estilos.filaEncabezado}>
            <View style={estilos.textoEncabezado}>
              <Pressable onPress={handleCerrarSesion}>
                <Text style={estilos.saludo}>
                  ¡Hola, {primerNombre}! 💕
                </Text>
              </Pressable>
              <Text style={estilos.resumen}>{textoAmor}</Text>
            </View>
            <TouchableOpacity onPress={abrir} style={estilos.botonTema} activeOpacity={0.7}>
              <Text style={[estilos.iconoTema, { color: colores.textoPrimario }]}>☰</Text>
            </TouchableOpacity>
          </View>
        </View>

        <MonthNavigator
          etiqueta={etiquetaMes}
          onAnterior={irMesAnterior}
          onSiguiente={irMesSiguiente}
          puedeSiguiente={!esHoy}
        />

        <View style={estilos.contenedorProgreso}>
          <View style={estilos.barraProgreso}>
            <View
              style={[
                estilos.rellenoProgreso,
                { width: total > 0 ? `${(subidos / total) * 100}%` : '0%' },
              ]}
            />
          </View>
        </View>

        {cargando ? (
          <View style={{ paddingHorizontal: ESPACIADO.md, gap: ESPACIADO.md }}>
            {Array.from({ length: 3 }).map((_, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: ESPACIADO.md }}>
                <Skeleton height={120} borderRadius={16} style={{ flex: 1 }} />
                <Skeleton height={120} borderRadius={16} style={{ flex: 1 }} />
              </View>
            ))}
          </View>
        ) : error ? (
          <View style={estilos.contenedorError}>
            <Text style={estilos.textoError}>{error}</Text>
            <TouchableOpacity onPress={cargarDocumentos}>
              <Text style={estilos.textoReintentar}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={categoriaDocumentos}
            keyExtractor={(item) => item.categoria.id}
            numColumns={2}
            contentContainerStyle={estilos.grilla}
            columnWrapperStyle={estilos.fila}
            refreshControl={
              <RefreshControl refreshing={cargando} onRefresh={cargarDocumentos} tintColor={colores.acento} />
            }
            renderItem={({ item }) => (
              <CategoryCard item={item} onPress={() => abrirSheet(item)} />
            )}
          />
        )}
      </SafeAreaView>

      {/* ── Modal cerrar sesión ── */}
      <Modal
        transparent
        animationType="fade"
        visible={mostrarModalSalida}
        onRequestClose={() => setMostrarModalSalida(false)}
      >
        <View style={estilosModal.overlay}>
          {/* Gotas de lluvia */}
          {gotasAnims.map((anim, i) => {
            const { x, h, opacity } = gotasConfig[i]
            const translateY = anim.interpolate({
              inputRange:  [0, 1],
              outputRange: [-h, ALTURA_PANTALLA + h],
            })
            return (
              <Animated.View
                key={i}
                pointerEvents="none"
                style={{
                  position:        'absolute',
                  left:            x,
                  top:             0,
                  width:           1.5,
                  height:          h,
                  backgroundColor: 'rgba(180, 220, 255, 0.85)',
                  borderRadius:    1,
                  opacity,
                  transform:       [{ translateY }],
                }}
              />
            )
          })}

          {/* Tarjeta */}
          <View style={[estilosModal.tarjeta, { backgroundColor: colores.superficie }]}>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 4 }}>
              <Text style={estilosModal.emoji}>🥺</Text>
              <Text style={estilosModal.emoji}>❤️</Text>
            </View>
            <Text style={[estilosModal.titulo, { color: colores.textoPrimario }]}>
              No salgas nunca de mi corazón, porfis...
            </Text> 
            <View style={estilosModal.botones}>
              <TouchableOpacity
                style={[estilosModal.boton, { borderWidth: 1.5, borderColor: colores.borde }]}
                onPress={() => setMostrarModalSalida(false)}
              >
                <Text style={[estilosModal.textoBtn, { color: colores.textoPrimario }]}>
                  Me quedo
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[estilosModal.boton, { backgroundColor: colores.acento }]}
                onPress={async () => {
                  setMostrarModalSalida(false)
                  await cerrarSesion()
                  reset()
                }}
              >
                <Text style={[estilosModal.textoBtn, { color: '#fff' }]}>
                  Voy y vuelvo
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Bottom sheet documento ── */}
      {sheetVisible && (
        <>
          <Animated.View style={[estilos.backdrop, { opacity: backdropOpacitySheet }]}>
            <TouchableOpacity style={{ flex: 1 }} onPress={cerrarSheet} activeOpacity={1} />
          </Animated.View>

          <Animated.View
            style={[
              estilos.bottomSheet,
              { backgroundColor: colores.superficie, transform: [{ translateY: translateYSheet }] },
            ]}
            {...panResponderSheet.panHandlers}
          >
            <View style={estilos.dragHandleZona}>
              <View style={[estilos.dragHandleBar, { backgroundColor: colores.borde }]} />
            </View>

            {categoriaSeleccionada && (
              <DocumentoDetalleSheet
                categoriaId={categoriaSeleccionada}
                onScrollY={(y) => { scrollYSheet.current = y }}
              />
            )}
          </Animated.View>
        </>
      )}
    </View>
    </AnimatedTabScreen>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    contenedor:         { flex: 1, backgroundColor: c.fondo },
    encabezado:         { paddingHorizontal: ESPACIADO.lg, paddingTop: ESPACIADO.md, paddingBottom: ESPACIADO.sm },
    filaEncabezado:     { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
    textoEncabezado:    { flex: 1, gap: 2 },
    saludo:             { fontSize: FUENTE.xl, fontWeight: '700', fontStyle: 'italic', color: c.textoPrimario },
    resumen:            { fontSize: FUENTE.sm, color: c.textoSecundario },
    botonTema:          { width: 40, height: 40, borderRadius: 20, backgroundColor: c.superficie, alignItems: 'center', justifyContent: 'center', marginLeft: ESPACIADO.sm },
    iconoTema:          { fontSize: 20 },
    contenedorProgreso: { paddingHorizontal: ESPACIADO.lg, paddingBottom: ESPACIADO.md },
    barraProgreso:      { height: 4, backgroundColor: c.superficieAlt, borderRadius: 2, overflow: 'hidden' },
    rellenoProgreso:    { height: '100%', backgroundColor: c.exito, borderRadius: 2 },
    grilla:             { paddingHorizontal: ESPACIADO.md, paddingBottom: ESPACIADO.xl, gap: ESPACIADO.md },
    fila:               { gap: ESPACIADO.md },
    contenedorError:    { flex: 1, alignItems: 'center', justifyContent: 'center', gap: ESPACIADO.md },
    textoError:         { color: c.error, fontSize: FUENTE.md },
    textoReintentar:    { color: c.acento, fontSize: FUENTE.md, fontWeight: '600' },
    // Bottom sheet
    backdrop:           { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000' },
    bottomSheet:        { position: 'absolute', left: 0, right: 0, bottom: 0, height: SHEET_HEIGHT, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' },
    dragHandleZona:     { alignItems: 'center', paddingVertical: 12 },
    dragHandleBar:      { width: 40, height: 4, borderRadius: 2 },
  })
}

const estilosModal = StyleSheet.create({
  overlay:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.68)', alignItems: 'center', justifyContent: 'center' },
  tarjeta:  { width: ANCHO_PANTALLA * 0.82, borderRadius: 24, padding: 28, alignItems: 'center', gap: 10 },
  emoji:    { fontSize: 64, lineHeight: 80, marginBottom: 4 },
  titulo:   { fontSize: 21, fontWeight: '700', textAlign: 'center', lineHeight: 30 },
  botones:  { flexDirection: 'row', gap: 12, marginTop: 16, width: '100%' },
  boton:    { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  textoBtn: { fontSize: 15, fontWeight: '600' },
})
