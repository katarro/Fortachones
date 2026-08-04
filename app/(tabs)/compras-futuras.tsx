import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, Modal, TextInput, Image, KeyboardAvoidingView,
  Platform, ScrollView, Alert, Animated, PanResponder, Dimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AnimatedTabScreen } from '../../src/components/ui/AnimatedTabScreen'
import { Skeleton } from '../../src/components/ui/Skeleton'
import * as ImagePicker from 'expo-image-picker'
import { useAuthStore } from '../../src/features/auth/authStore'
import { useThemeStore, type Colores } from '../../src/features/theme/themeStore'
import { useSidebarStore } from '../../src/features/ui/sidebarStore'
import {
  obtenerComprasFuturas,
  agregarCompraFutura,
  actualizarCompraFutura,
  eliminarCompraFutura,
  marcarComoComprado,
} from '../../src/features/compras/comprasService'
import { useComprasRealtime } from '../../src/features/compras/useComprasRealtime'
import { notificarNuevaCompra } from '../../src/features/notifications/notificationService'
import { FUENTE, ESPACIADO, RADIO } from '../../src/lib/constants'
import type { CompraFutura } from '../../src/types'

const { height: ALTURA_PANTALLA } = Dimensions.get('window')
const SHEET_HEIGHT = ALTURA_PANTALLA * 0.82

// ─── Opciones comunes del picker ──────────────────────────────────────────────

const OPCIONES_PICKER: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.5,
  allowsEditing: true,
  aspect: [1, 1],
  exif: false,
}

// ─── Item de la lista ─────────────────────────────────────────────────────────

function ItemCompra({
  item,
  onSeleccionar,
  colores,
}: {
  item: CompraFutura
  onSeleccionar: (item: CompraFutura) => void
  colores: Colores
}) {
  const estilos = useMemo(() => crearEstilosItem(colores), [colores])

  return (
    <TouchableOpacity
      style={[estilos.item, item.comprado && estilos.itemComprado]}
      onPress={() => onSeleccionar(item)}
      activeOpacity={0.75}
    >
      <View style={{ position: 'relative' }}>
        {item.foto_url ? (
          <Image source={{ uri: item.foto_url }} style={estilos.miniatura} resizeMode="cover" />
        ) : (
          <View style={estilos.miniaturaVacia}>
            <Text style={estilos.iconoSinFoto}>🛒</Text>
          </View>
        )}
        {item.comprado && (
          <View style={estilos.badgeComprado}>
            <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>✓</Text>
          </View>
        )}
      </View>

      <View style={estilos.info}>
        <Text style={[estilos.nombre, item.comprado && estilos.nombreComprado]} numberOfLines={1}>
          {item.nombre}
        </Text>
        {item.descripcion ? (
          <Text style={estilos.descripcion} numberOfLines={2}>{item.descripcion}</Text>
        ) : null}
        <Text style={estilos.cantidad}>Cantidad: {item.cantidad}</Text>
        {item.perfiles?.nombre_completo ? (
          <View style={estilos.chipCreador}>
            <Text style={estilos.chipCorazon}>🩷</Text>
            <Text style={estilos.chipNombre}>
              {item.perfiles.nombre_completo}
            </Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  )
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

export default function PantallaComprasFuturas() {
  const { colores } = useThemeStore()
  const { abrir } = useSidebarStore()
  const estilos = useMemo(() => crearEstilos(colores), [colores])
  const usuario = useAuthStore((s) => s.usuario)
  const hogarId = usuario?.perfil?.hogar_id ?? ''

  const [compras, setCompras]     = useState<CompraFutura[]>([])
  const [cargando, setCargando]   = useState(false)
  const [modalVisible, setModal]  = useState(false)

  // Formulario — agregar
  const [nombre, setNombre]       = useState('')
  const [descripcion, setDesc]    = useState('')
  const [cantidad, setCantidad]   = useState('1')
  const [fotoUri, setFotoUri]     = useState<string | null>(null)
  const [fotoExt, setFotoExt]     = useState<string>('jpg')
  const [guardando, setGuardando] = useState(false)
  const [errorForm, setErrorForm] = useState<string | null>(null)

  // Detalle / edición
  const [itemSeleccionado, setItemSeleccionado] = useState<CompraFutura | null>(null)
  const [detalleVisible, setDetalleVisible]     = useState(false)
  const [modalEditar, setModalEditar]           = useState(false)
  const [editNombre, setEditNombre]             = useState('')
  const [editDesc, setEditDesc]                 = useState('')
  const [editCantidad, setEditCantidad]         = useState('1')
  const [editFotoUri, setEditFotoUri]           = useState<string | null>(null)
  const [editFotoExt, setEditFotoExt]           = useState('jpg')
  const [editFotoVista, setEditFotoVista]       = useState<string | null>(null)
  const [editEliminarFoto, setEditEliminarFoto] = useState(false)
  const [editComprado, setEditComprado]         = useState(false)
  const [editGuardando, setEditGuardando]       = useState(false)
  const [editError, setEditError]               = useState<string | null>(null)

  const translateYDetalle = useRef(new Animated.Value(SHEET_HEIGHT)).current
  const backdropOpacity   = useRef(new Animated.Value(0)).current
  const scrollYDetalle    = useRef(0)

  const panResponderDetalle = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, { dy }) => scrollYDetalle.current <= 0 && dy > 5,
      onPanResponderMove: (_, { dy }) => {
        if (dy > 0) {
          translateYDetalle.setValue(dy)
          backdropOpacity.setValue(0.5 * (1 - Math.min(dy / SHEET_HEIGHT, 1)))
        }
      },
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > 120 || vy > 0.8) {
          Animated.parallel([
            Animated.timing(translateYDetalle, { toValue: SHEET_HEIGHT, duration: 250, useNativeDriver: true }),
            Animated.timing(backdropOpacity, { toValue: 0, duration: 250, useNativeDriver: true }),
          ]).start(() => {
            setDetalleVisible(false)
            translateYDetalle.setValue(SHEET_HEIGHT)
          })
        } else {
          Animated.parallel([
            Animated.spring(translateYDetalle, { toValue: 0, useNativeDriver: true }),
            Animated.timing(backdropOpacity, { toValue: 0.5, duration: 200, useNativeDriver: true }),
          ]).start()
        }
      },
    })
  ).current

  useEffect(() => {
    if (detalleVisible) {
      Animated.parallel([
        Animated.spring(translateYDetalle, { toValue: 0, useNativeDriver: true, tension: 65, friction: 11 }),
        Animated.timing(backdropOpacity, { toValue: 0.5, duration: 300, useNativeDriver: true }),
      ]).start()
    }
  }, [detalleVisible])

  const cargar = useCallback(async () => {
    if (!hogarId) return
    setCargando(true)
    const { datos, error } = await obtenerComprasFuturas(hogarId)
    setCargando(false)
    if (error || !datos) return
    setCompras(datos)
  }, [hogarId])

  // ── Realtime sync ──────────────────────────────────────────────────────────

  useComprasRealtime(hogarId, cargar)

  async function handleMarcarComprado() {
    if (!itemSeleccionado) return
    const { datos, error } = await marcarComoComprado(itemSeleccionado.id)
    if (error || !datos) return
    setCompras((prev) => prev.map((c) => c.id === datos.id ? datos : c))
    setItemSeleccionado(datos)
  }

  useEffect(() => { cargar() }, [cargar])

  function elegirFoto() {
    if (Platform.OS === 'web') { abrirGaleria(); return }
    Alert.alert('Agregar foto', 'Elige una opción', [
      { text: 'Cámara',   onPress: abrirCamara },
      { text: 'Galería',  onPress: abrirGaleria },
      { text: 'Cancelar', style: 'cancel' },
    ])
  }

  async function abrirCamara() {
    const permiso = await ImagePicker.requestCameraPermissionsAsync()
    if (!permiso.granted) { Alert.alert('Permiso requerido', 'Necesitamos acceso a tu cámara.'); return }
    const resultado = await ImagePicker.launchCameraAsync(OPCIONES_PICKER)
    if (resultado.canceled) return
    aplicarFoto(resultado.assets[0])
  }

  async function abrirGaleria() {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permiso.granted) { Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería.'); return }
    const resultado = await ImagePicker.launchImageLibraryAsync(OPCIONES_PICKER)
    if (resultado.canceled) return
    aplicarFoto(resultado.assets[0])
  }

  function aplicarFoto(asset: ImagePicker.ImagePickerAsset) {
    setFotoUri(asset.uri)
    const ext = asset.uri.split('.').pop()?.toLowerCase().replace(/\?.*$/, '') ?? 'jpg'
    setFotoExt(['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? ext : 'jpg')
  }

  function resetForm() {
    setNombre(''); setDesc(''); setCantidad('1')
    setFotoUri(null); setFotoExt('jpg'); setErrorForm(null)
  }

  async function handleGuardar() {
    if (!nombre.trim()) { setErrorForm('El nombre es obligatorio'); return }
    const cantNum = parseInt(cantidad, 10)
    if (isNaN(cantNum) || cantNum < 1) { setErrorForm('La cantidad debe ser mayor a 0'); return }
    if (!usuario) return

    setGuardando(true); setErrorForm(null)

    const { datos, error } = await agregarCompraFutura({
      hogarId,
      usuarioId:     usuario.id,
      nombre, descripcion,
      cantidad:      cantNum,
      fotoUri:       fotoUri ?? undefined,
      fotoExtension: fotoUri ? fotoExt : undefined,
    })

    setGuardando(false)
    if (error || !datos) { setErrorForm(error ?? 'Error al guardar'); return }
    setCompras((prev) => [datos, ...prev])
    setModal(false)
    resetForm()
    notificarNuevaCompra(nombre)
  }

  async function handleEliminar(id: string) {
    await eliminarCompraFutura(id)
    setCompras((prev) => prev.filter((c) => c.id !== id))
  }

  function abrirDetalle(item: CompraFutura) {
    translateYDetalle.setValue(SHEET_HEIGHT)
    backdropOpacity.setValue(0)
    setItemSeleccionado(item)
    setDetalleVisible(true)
  }

  function cerrarDetalle(callback?: () => void) {
    Animated.parallel([
      Animated.timing(translateYDetalle, { toValue: SHEET_HEIGHT, duration: 250, useNativeDriver: true }),
      Animated.timing(backdropOpacity, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start(() => {
      setDetalleVisible(false)
      callback?.()
    })
  }

  function abrirEditar() {
    if (!itemSeleccionado) return
    setEditNombre(itemSeleccionado.nombre)
    setEditDesc(itemSeleccionado.descripcion ?? '')
    setEditCantidad(String(itemSeleccionado.cantidad))
    setEditFotoUri(null); setEditFotoExt('jpg')
    setEditFotoVista(itemSeleccionado.foto_url)
    setEditEliminarFoto(false); setEditError(null)
    setEditComprado(itemSeleccionado.comprado ?? false)
    cerrarDetalle(() => setModalEditar(true))
  }

  function confirmarEliminarDetalle() {
    if (!itemSeleccionado) return
    const id = itemSeleccionado.id
    const nomItem = itemSeleccionado.nombre
    const itemActual = itemSeleccionado
    cerrarDetalle(() => {
      Alert.alert(
        'Eliminar artículo',
        `¿Eliminar "${nomItem}" de la lista?`,
        [
          { text: 'Cancelar', style: 'cancel', onPress: () => abrirDetalle(itemActual) },
          { text: 'Eliminar', style: 'destructive', onPress: () => { handleEliminar(id); setItemSeleccionado(null) } },
        ]
      )
    })
  }

  function elegirFotoEdicion() {
    if (Platform.OS === 'web') { abrirGaleriaEdicion(); return }
    Alert.alert('Agregar foto', 'Elige una opción', [
      { text: 'Cámara',   onPress: abrirCamaraEdicion },
      { text: 'Galería',  onPress: abrirGaleriaEdicion },
      { text: 'Cancelar', style: 'cancel' },
    ])
  }

  async function abrirCamaraEdicion() {
    const permiso = await ImagePicker.requestCameraPermissionsAsync()
    if (!permiso.granted) { Alert.alert('Permiso requerido', 'Necesitamos acceso a tu cámara.'); return }
    const resultado = await ImagePicker.launchCameraAsync(OPCIONES_PICKER)
    if (resultado.canceled) return
    aplicarFotoEdicion(resultado.assets[0])
  }

  async function abrirGaleriaEdicion() {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permiso.granted) { Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería.'); return }
    const resultado = await ImagePicker.launchImageLibraryAsync(OPCIONES_PICKER)
    if (resultado.canceled) return
    aplicarFotoEdicion(resultado.assets[0])
  }

  function aplicarFotoEdicion(asset: ImagePicker.ImagePickerAsset) {
    setEditFotoUri(asset.uri)
    const ext = asset.uri.split('.').pop()?.toLowerCase().replace(/\?.*$/, '') ?? 'jpg'
    setEditFotoExt(['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? ext : 'jpg')
    setEditEliminarFoto(false)
  }

  async function handleGuardarEdicion() {
    if (!editNombre.trim()) { setEditError('El nombre es obligatorio'); return }
    const cantNum = parseInt(editCantidad, 10)
    if (isNaN(cantNum) || cantNum < 1) { setEditError('La cantidad debe ser mayor a 0'); return }
    if (!itemSeleccionado) return

    setEditGuardando(true); setEditError(null)

    const { datos, error } = await actualizarCompraFutura({
      id:                 itemSeleccionado.id,
      hogarId,
      nombre:             editNombre,
      descripcion:        editDesc,
      cantidad:           cantNum,
      comprado:           editComprado,
      nuevaFotoUri:       editFotoUri ?? undefined,
      nuevaFotoExtension: editFotoUri ? editFotoExt : undefined,
      eliminarFoto:       editEliminarFoto,
    })

    setEditGuardando(false)
    if (error || !datos) { setEditError(error ?? 'Error al guardar'); return }

    setCompras((prev) => prev.map((c) => c.id === datos.id ? datos : c))
    setModalEditar(false)
    setItemSeleccionado(null)
  }

  return (
    <AnimatedTabScreen tabName="compras-futuras">
    <View style={{ flex: 1 }}>
      <SafeAreaView style={estilos.contenedor}>
        <View style={estilos.encabezado}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={estilos.titulo}>Lista de compras 🛒</Text>
            <Text style={estilos.subtitulo}>Toca un ítem para ver el detalle</Text>
          </View>
          <TouchableOpacity onPress={abrir} style={estilos.botonTema} activeOpacity={0.7}>
            <Text style={[estilos.iconoTema, { color: colores.textoPrimario }]}>☰</Text>
          </TouchableOpacity>
        </View>

        {cargando && compras.length === 0 ? (
          <View style={estilos.skeletonLista}>
            {Array.from({ length: 5 }).map((_, i) => (
              <View key={i} style={estilos.skeletonItem}>
                <Skeleton width={64} height={64} borderRadius={RADIO.md} />
                <View style={{ flex: 1, gap: 8 }}>
                  <Skeleton height={15} width="60%" borderRadius={RADIO.sm} />
                  <Skeleton height={12} width="80%" borderRadius={RADIO.sm} />
                  <Skeleton height={12} width="35%" borderRadius={RADIO.sm} />
                </View>
              </View>
            ))}
          </View>
        ) : compras.length === 0 ? (
          <View style={estilos.vacio}>
            <Text style={estilos.iconoVacio}>🛍️</Text>
            <Text style={estilos.textoVacio}>Nada en la lista aún</Text>
            <Text style={estilos.subtextoVacio}>Agrega artículos que quieran comprar juntos ❤️</Text>
          </View>
        ) : (
          <FlatList
            data={compras}
            keyExtractor={(item) => item.id}
            contentContainerStyle={estilos.lista}
            renderItem={({ item }) => (
              <ItemCompra item={item} onSeleccionar={abrirDetalle} colores={colores} />
            )}
          />
        )}

        <TouchableOpacity
          style={estilos.fab}
          onPress={() => { resetForm(); setModal(true) }}
          activeOpacity={0.85}
        >
          <Text style={estilos.fabTexto}>+</Text>
        </TouchableOpacity>

        {/* ── Modal agregar ── */}
        <Modal
          visible={modalVisible}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => { setModal(false); resetForm() }}
        >
          <KeyboardAvoidingView
            style={[estilos.modal, { backgroundColor: colores.fondo }]}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView contentContainerStyle={estilos.modalScroll} keyboardShouldPersistTaps="handled">
              <View style={estilos.modalEncabezado}>
                <Text style={[estilos.modalTitulo, { color: colores.textoPrimario }]}>Nuevo artículo</Text>
                <TouchableOpacity onPress={() => { setModal(false); resetForm() }}>
                  <Text style={{ fontSize: 22, color: colores.textoSecundario }}>✕</Text>
                </TouchableOpacity>
              </View>

              <TextInput
                style={[estilos.input, { backgroundColor: colores.superficie, color: colores.textoPrimario, borderColor: colores.borde }]}
                placeholder="Nombre del artículo *"
                placeholderTextColor={colores.textoSecundario}
                value={nombre}
                onChangeText={setNombre}
                autoCapitalize="sentences"
              />
              <TextInput
                style={[estilos.input, estilos.inputMultilinea, { backgroundColor: colores.superficie, color: colores.textoPrimario, borderColor: colores.borde }]}
                placeholder="Descripción (opcional)"
                placeholderTextColor={colores.textoSecundario}
                value={descripcion}
                onChangeText={setDesc}
                multiline
                numberOfLines={3}
                autoCapitalize="sentences"
              />
              <TextInput
                style={[estilos.input, { backgroundColor: colores.superficie, color: colores.textoPrimario, borderColor: colores.borde }]}
                placeholder="Cantidad"
                placeholderTextColor={colores.textoSecundario}
                value={cantidad}
                onChangeText={setCantidad}
                keyboardType="numeric"
              />

              <View style={estilos.filaFoto}>
                <TouchableOpacity
                  style={[estilos.botonFoto, { backgroundColor: colores.superficie, borderColor: colores.borde }]}
                  onPress={elegirFoto}
                  activeOpacity={0.75}
                >
                  {fotoUri ? (
                    <Image source={{ uri: fotoUri }} style={estilos.thumbFoto} resizeMode="cover" />
                  ) : (
                    <Text style={{ fontSize: 28 }}>📷</Text>
                  )}
                </TouchableOpacity>
                <View style={estilos.infoFoto}>
                  <Text style={{ color: colores.textoPrimario, fontSize: FUENTE.sm, fontWeight: '500' }}>
                    {fotoUri ? 'Foto seleccionada' : 'Foto (opcional)'}
                  </Text>
                  <Text style={{ color: colores.textoSecundario, fontSize: FUENTE.xs, marginTop: 2 }}>
                    {fotoUri ? 'Toca la miniatura para cambiar' : 'Toca para agregar desde\ncámara o galería'}
                  </Text>
                  {fotoUri && (
                    <TouchableOpacity onPress={() => setFotoUri(null)} style={{ marginTop: 4 }}>
                      <Text style={{ color: colores.error, fontSize: FUENTE.xs }}>Quitar foto</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {errorForm && <Text style={[estilos.error, { color: colores.error }]}>{errorForm}</Text>}

              <TouchableOpacity
                style={[estilos.botonGuardar, { backgroundColor: colores.acento }, guardando && { opacity: 0.6 }]}
                onPress={handleGuardar}
                disabled={guardando}
                activeOpacity={0.85}
              >
                {guardando
                  ? <ActivityIndicator color={colores.blanco} />
                  : <Text style={[estilos.botonGuardarTexto, { color: colores.blanco }]}>Agregar a la lista ❤️</Text>
                }
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>

        {/* ── Modal editar ── */}
        <Modal
          visible={modalEditar}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setModalEditar(false)}
        >
          <KeyboardAvoidingView
            style={[estilos.modal, { backgroundColor: colores.fondo }]}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView contentContainerStyle={estilos.modalScroll} keyboardShouldPersistTaps="handled">
              <View style={estilos.modalEncabezado}>
                <Text style={[estilos.modalTitulo, { color: colores.textoPrimario }]}>Editar artículo</Text>
                <TouchableOpacity onPress={() => setModalEditar(false)}>
                  <Text style={{ fontSize: 22, color: colores.textoSecundario }}>✕</Text>
                </TouchableOpacity>
              </View>

              <TextInput
                style={[estilos.input, { backgroundColor: colores.superficie, color: colores.textoPrimario, borderColor: colores.borde }]}
                placeholder="Nombre del artículo *"
                placeholderTextColor={colores.textoSecundario}
                value={editNombre}
                onChangeText={setEditNombre}
                autoCapitalize="sentences"
              />
              <TextInput
                style={[estilos.input, estilos.inputMultilinea, { backgroundColor: colores.superficie, color: colores.textoPrimario, borderColor: colores.borde }]}
                placeholder="Descripción (opcional)"
                placeholderTextColor={colores.textoSecundario}
                value={editDesc}
                onChangeText={setEditDesc}
                multiline
                numberOfLines={3}
                autoCapitalize="sentences"
              />
              <TextInput
                style={[estilos.input, { backgroundColor: colores.superficie, color: colores.textoPrimario, borderColor: colores.borde }]}
                placeholder="Cantidad"
                placeholderTextColor={colores.textoSecundario}
                value={editCantidad}
                onChangeText={setEditCantidad}
                keyboardType="numeric"
              />

              <TouchableOpacity
                style={[estilos.toggleRow, { backgroundColor: colores.superficie, borderColor: colores.borde }]}
                onPress={() => setEditComprado((v) => !v)}
                activeOpacity={0.7}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colores.textoPrimario, fontSize: FUENTE.md, fontWeight: '600' }}>Estado</Text>
                  <Text style={{ color: colores.textoSecundario, fontSize: FUENTE.xs, marginTop: 2 }}>
                    {editComprado ? 'Marcado como comprado' : 'Pendiente de compra'}
                  </Text>
                </View>
                <View style={[estilos.toggleChip, { backgroundColor: editComprado ? colores.exito : colores.superficieAlt }]}>
                  <Text style={{ color: editComprado ? '#fff' : colores.textoSecundario, fontSize: FUENTE.xs, fontWeight: '700' }}>
                    {editComprado ? '✓ Comprado' : 'Pendiente'}
                  </Text>
                </View>
              </TouchableOpacity>

              {(() => {
                const display = editFotoUri ?? (!editEliminarFoto ? editFotoVista : null)
                return (
                  <View style={estilos.filaFoto}>
                    <TouchableOpacity
                      style={[estilos.botonFoto, { backgroundColor: colores.superficie, borderColor: colores.borde }]}
                      onPress={elegirFotoEdicion}
                      activeOpacity={0.75}
                    >
                      {display ? (
                        <Image source={{ uri: display }} style={estilos.thumbFoto} resizeMode="cover" />
                      ) : (
                        <Text style={{ fontSize: 28 }}>📷</Text>
                      )}
                    </TouchableOpacity>
                    <View style={estilos.infoFoto}>
                      <Text style={{ color: colores.textoPrimario, fontSize: FUENTE.sm, fontWeight: '500' }}>
                        {display ? 'Foto seleccionada' : 'Foto (opcional)'}
                      </Text>
                      <Text style={{ color: colores.textoSecundario, fontSize: FUENTE.xs, marginTop: 2 }}>
                        {display ? 'Toca la miniatura para cambiar' : 'Toca para agregar desde\ncámara o galería'}
                      </Text>
                      {display && (
                        <TouchableOpacity
                          onPress={() => { setEditFotoUri(null); setEditEliminarFoto(true) }}
                          style={{ marginTop: 4 }}
                        >
                          <Text style={{ color: colores.error, fontSize: FUENTE.xs }}>Quitar foto</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                )
              })()}

              {editError && <Text style={[estilos.error, { color: colores.error }]}>{editError}</Text>}

              <TouchableOpacity
                style={[estilos.botonGuardar, { backgroundColor: colores.acento }, editGuardando && { opacity: 0.6 }]}
                onPress={handleGuardarEdicion}
                disabled={editGuardando}
                activeOpacity={0.85}
              >
                {editGuardando
                  ? <ActivityIndicator color={colores.blanco} />
                  : <Text style={[estilos.botonGuardarTexto, { color: colores.blanco }]}>Guardar cambios</Text>
                }
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>

      {/* ── Bottom sheet detalle ── */}
      {detalleVisible && (
        <>
          <Animated.View style={[estilos.backdrop, { opacity: backdropOpacity }]}>
            <TouchableOpacity style={{ flex: 1 }} onPress={() => cerrarDetalle()} activeOpacity={1} />
          </Animated.View>

          <Animated.View
            style={[
              estilos.bottomSheet,
              { backgroundColor: colores.superficie, transform: [{ translateY: translateYDetalle }] },
            ]}
            {...panResponderDetalle.panHandlers}
          >
            <View style={estilos.dragHandleZona}>
              <View style={[estilos.dragHandleBar, { backgroundColor: colores.borde }]} />
            </View>

            <ScrollView
              contentContainerStyle={estilos.detalleScroll}
              showsVerticalScrollIndicator={false}
              onScroll={(e) => { scrollYDetalle.current = e.nativeEvent.contentOffset.y }}
              scrollEventThrottle={16}
            >
              <View style={estilos.modalEncabezado}>
                <Text style={[estilos.modalTitulo, { color: colores.textoPrimario }]} numberOfLines={1}>
                  {itemSeleccionado?.nombre}
                </Text>
                <TouchableOpacity onPress={() => cerrarDetalle()}>
                  <Text style={{ fontSize: 22, color: colores.textoSecundario }}>✕</Text>
                </TouchableOpacity>
              </View>

              {itemSeleccionado?.foto_url ? (
                <Image
                  source={{ uri: itemSeleccionado.foto_url }}
                  style={estilos.detalleFoto}
                  resizeMode="contain"
                />
              ) : (
                <View style={[estilos.detalleFoto, estilos.detalleFotoVacia]}>
                  <Text style={{ fontSize: 48 }}>🛒</Text>
                </View>
              )}

              {itemSeleccionado?.descripcion ? (
                <Text style={[estilos.detalleDescripcion, { color: colores.textoSecundario }]}>
                  {itemSeleccionado.descripcion}
                </Text>
              ) : null}

              <Text style={[estilos.detalleCantidad, { color: colores.acento }]}>
                Cantidad: {itemSeleccionado?.cantidad}
              </Text>

              {itemSeleccionado?.comprado && (
                <View style={[estilos.badgeCompradoDetalle, { backgroundColor: `${colores.exito}22` }]}>
                  <Text style={{ color: colores.exito, fontWeight: '700', fontSize: FUENTE.sm }}>✓ Comprado</Text>
                </View>
              )}

              <View style={estilos.detalleAcciones}>
                <TouchableOpacity
                  style={[estilos.accionBoton, { backgroundColor: colores.fondo, borderColor: colores.borde }]}
                  onPress={confirmarEliminarDetalle}
                  activeOpacity={0.75}
                >
                  <Text style={estilos.accionIcono}>🗑️</Text>
                  <Text style={[estilos.accionTexto, { color: colores.error }]}>Eliminar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[estilos.accionBoton, { backgroundColor: colores.fondo, borderColor: colores.borde }]}
                  onPress={abrirEditar}
                  activeOpacity={0.75}
                >
                  <Text style={estilos.accionIcono}>✏️</Text>
                  <Text style={[estilos.accionTexto, { color: colores.textoPrimario }]}>Editar</Text>
                </TouchableOpacity>
              </View>

              {!itemSeleccionado?.comprado && (
                <TouchableOpacity
                  style={[estilos.botonComprado, { backgroundColor: colores.exito }]}
                  onPress={handleMarcarComprado}
                  activeOpacity={0.85}
                >
                  <Text style={[estilos.accionTexto, { color: colores.blanco, fontSize: FUENTE.md }]}>✓  Marcar como comprada</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </Animated.View>
        </>
      )}
    </View>
    </AnimatedTabScreen>
  )
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

function crearEstilosItem(c: Colores) {
  return StyleSheet.create({
    item:           { flexDirection: 'row', backgroundColor: c.superficie, borderRadius: RADIO.lg, padding: ESPACIADO.sm, gap: ESPACIADO.sm, alignItems: 'center' },
    itemComprado:   { opacity: 0.6 },
    miniatura:      { width: 64, height: 64, borderRadius: RADIO.md },
    miniaturaVacia: { width: 64, height: 64, borderRadius: RADIO.md, backgroundColor: c.superficieAlt, alignItems: 'center', justifyContent: 'center' },
    iconoSinFoto:   { fontSize: 28 },
    badgeComprado:  { position: 'absolute', bottom: 0, right: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: c.exito, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: c.superficie },
    info:           { flex: 1, gap: 2 },
    nombre:         { fontSize: FUENTE.md, fontWeight: '600', color: c.textoPrimario, marginRight: 8 },
    nombreComprado: { textDecorationLine: 'line-through', color: c.textoSecundario },
    descripcion:    { fontSize: FUENTE.sm, fontStyle: 'italic', color: c.textoSecundario, lineHeight: 18, marginRight: 8 },
    cantidad:       { fontSize: FUENTE.sm, color: c.acento, fontWeight: '500', marginTop: 2, marginRight: 8 },
    chipCreador:    { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end', marginTop: 4, marginRight: 4, backgroundColor: c.superficieAlt, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
    chipCorazon:    { fontSize: 11 },
    chipNombre:     { fontSize: FUENTE.xs, color: c.textoSecundario, fontWeight: '500' },
  })
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    contenedor:           { flex: 1, backgroundColor: c.fondo },
    encabezado:           { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: ESPACIADO.lg, paddingTop: ESPACIADO.md, paddingBottom: ESPACIADO.sm },
    botonTema:            { width: 40, height: 40, borderRadius: 20, backgroundColor: c.superficie, alignItems: 'center', justifyContent: 'center', marginLeft: ESPACIADO.sm },
    iconoTema:            { fontSize: 20 },
    titulo:               { fontSize: FUENTE.xl, fontWeight: '700', fontStyle: 'italic', color: c.textoPrimario },
    subtitulo:            { fontSize: FUENTE.xs, color: c.textoSecundario },
    skeletonLista:        { padding: ESPACIADO.md, gap: ESPACIADO.md },
    skeletonItem:         { flexDirection: 'row', gap: ESPACIADO.sm, alignItems: 'center' },
    lista:                { padding: ESPACIADO.md, gap: ESPACIADO.sm, paddingBottom: 100 },
    vacio:                { flex: 1, alignItems: 'center', justifyContent: 'center', gap: ESPACIADO.md, paddingHorizontal: ESPACIADO.xl },
    iconoVacio:           { fontSize: 52 },
    textoVacio:           { fontSize: FUENTE.lg, fontWeight: '600', color: c.textoPrimario },
    subtextoVacio:        { fontSize: FUENTE.sm, color: c.textoSecundario, textAlign: 'center' },
    fab:                  { position: 'absolute', bottom: 24, right: 24, width: 56, height: 56, borderRadius: 28, backgroundColor: c.acento, alignItems: 'center', justifyContent: 'center', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4 },
    fabTexto:             { fontSize: 28, color: c.blanco, lineHeight: 32, marginTop: -2 },
    modal:                { flex: 1 },
    modalScroll:          { padding: ESPACIADO.lg, gap: ESPACIADO.md, paddingBottom: ESPACIADO.xxl },
    modalEncabezado:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: ESPACIADO.sm },
    modalTitulo:          { fontSize: FUENTE.xl, fontWeight: '700', fontStyle: 'italic' },
    input:                { borderRadius: RADIO.md, padding: ESPACIADO.md, fontSize: FUENTE.md, borderWidth: 1 },
    inputMultilinea:      { minHeight: 80, textAlignVertical: 'top' },
    filaFoto:             { flexDirection: 'row', alignItems: 'center', gap: ESPACIADO.md },
    botonFoto:            { width: 80, height: 80, borderRadius: RADIO.md, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    thumbFoto:            { width: 80, height: 80 },
    infoFoto:             { flex: 1 },
    error:                { fontSize: FUENTE.sm, textAlign: 'center' },
    botonGuardar:         { borderRadius: RADIO.md, padding: ESPACIADO.md, alignItems: 'center', marginTop: ESPACIADO.sm },
    botonGuardarTexto:    { fontSize: FUENTE.md, fontWeight: '600' },
    // Bottom sheet
    backdrop:             { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000' },
    bottomSheet:          { position: 'absolute', left: 0, right: 0, bottom: 0, height: SHEET_HEIGHT, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' },
    dragHandleZona:       { alignItems: 'center', paddingVertical: 12 },
    dragHandleBar:        { width: 40, height: 4, borderRadius: 2 },
    detalleScroll:        { padding: ESPACIADO.lg, gap: ESPACIADO.md, paddingBottom: ESPACIADO.xxl },
    detalleFoto:          { width: '100%', height: 220, borderRadius: RADIO.lg },
    detalleFotoVacia:     { backgroundColor: c.superficieAlt, alignItems: 'center', justifyContent: 'center' },
    detalleDescripcion:   { fontSize: FUENTE.md, fontStyle: 'italic', lineHeight: 22 },
    detalleCantidad:      { fontSize: FUENTE.md, fontWeight: '600' },
    badgeCompradoDetalle: { alignSelf: 'flex-start', paddingHorizontal: ESPACIADO.sm, paddingVertical: 4, borderRadius: RADIO.full },
    detalleAcciones:      { flexDirection: 'row', gap: ESPACIADO.md, marginTop: ESPACIADO.sm },
    accionBoton:          { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: ESPACIADO.md, borderRadius: RADIO.md, borderWidth: 1 },
    accionIcono:          { fontSize: 20 },
    accionTexto:          { fontSize: FUENTE.md, fontWeight: '600' },
    botonComprado:        { borderRadius: RADIO.md, padding: ESPACIADO.md, alignItems: 'center', marginTop: ESPACIADO.xs },
    toggleRow:            { flexDirection: 'row', alignItems: 'center', borderRadius: RADIO.md, padding: ESPACIADO.md, borderWidth: 1, gap: ESPACIADO.sm },
    toggleChip:           { paddingHorizontal: ESPACIADO.sm, paddingVertical: 6, borderRadius: RADIO.full, minWidth: 80, alignItems: 'center' },
  })
}
