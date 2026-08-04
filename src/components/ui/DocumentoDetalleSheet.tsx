import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, TextInput, Image, Modal, Dimensions, StatusBar,
} from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import * as DocumentPicker from 'expo-document-picker'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useAuthStore } from '../../features/auth/authStore'
import { useDocumentStore } from '../../features/documents/documentStore'
import {
  obtenerDocumentosMes,
  subirDocumento,
  actualizarMonto,
  quitarDocumento,
} from '../../features/documents/documentService'
import { cancelarSiCompleto } from '../../features/notifications/notificationService'
import { CATEGORIAS, COLORES_ESTADO, FUENTE, ESPACIADO, RADIO } from '../../lib/constants'
import { useThemeStore, type Colores } from '../../features/theme/themeStore'
import type { CategoriaId, Documento } from '../../types'

export function DocumentoDetalleSheet({
  categoriaId,
  onScrollY,
}: {
  categoriaId: CategoriaId
  onScrollY: (y: number) => void
}) {
  const categoria  = CATEGORIAS[categoriaId]
  const usuario    = useAuthStore((s) => s.usuario)
  const { mesActual, anioActual, categoriaDocumentos, setCategoriaDocumentos } = useDocumentStore()
  const { colores } = useThemeStore()
  const estilos     = useMemo(() => crearEstilos(colores), [colores])

  const [documento, setDocumento]     = useState<Documento | null>(null)
  const [monto, setMonto]             = useState('')
  const [subiendo, setSubiendo]       = useState(false)
  const [previsualizacion, setPrev]   = useState<string | null>(null)
  const [editandoMonto, setEditando]  = useState(false)
  const [montoEdit, setMontoEdit]     = useState('')
  const [imagenAmpliada, setImagenAmpliada] = useState(false)
  const [quitando, setQuitando] = useState(false)

  const hogarId   = usuario?.perfil?.hogar_id
  const usuarioId = usuario?.id

  const etiquetaMes = format(new Date(anioActual, mesActual - 1), 'MMMM yyyy', { locale: es })

  useEffect(() => {
    const encontrado = categoriaDocumentos.find((cd) => cd.categoria.id === categoriaId)
    setDocumento(encontrado?.documento ?? null)
    setPrev(encontrado?.documento?.url_archivo ?? null)
  }, [categoriaDocumentos, categoriaId])

  useEffect(() => { setMonto(''); setEditando(false) }, [categoriaId])

  const refrescarStore = useCallback(async () => {
    if (!hogarId) return
    const { datos } = await obtenerDocumentosMes({ hogarId, mes: mesActual, anio: anioActual })
    if (datos) {
      setCategoriaDocumentos(datos)
      const pendientes = datos
        .filter((cd) => !cd.documento || cd.documento.estado === 'pendiente')
        .map((cd) => cd.categoria.id)
      await cancelarSiCompleto(pendientes)
    }
  }, [hogarId, mesActual, anioActual])

  async function abrirCamara() {
    const permiso = await ImagePicker.requestCameraPermissionsAsync()
    if (!permiso.granted) { Alert.alert('Permiso necesario', 'Habilita la cámara en ajustes'); return }
    const resultado = await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.8 })
    if (!resultado.canceled) await procesarArchivo(resultado.assets[0].uri, 'jpg')
  }

  async function abrirArchivos() {
    const resultado = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true })
    if (!resultado.canceled && resultado.assets[0]) {
      const archivo = resultado.assets[0]
      await procesarArchivo(archivo.uri, archivo.name.split('.').pop()?.toLowerCase() ?? 'pdf')
    }
  }

  async function procesarArchivo(uri: string, extension: string) {
    if (!hogarId || !usuarioId) return
    setPrev(uri)
    setSubiendo(true)
    try {
      const montoNum = monto.trim() ? parseFloat(monto.replace(',', '.')) : undefined
      const { datos, error } = await subirDocumento({
        hogarId, usuarioId, categoriaId,
        mes: mesActual, anio: anioActual,
        uriArchivo: uri, extension, monto: montoNum,
      })
      if (error || !datos) { Alert.alert('Error', error ?? 'No se pudo subir el documento'); return }
      setDocumento(datos)
      await refrescarStore()
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'No se pudo subir el documento')
    } finally {
      setSubiendo(false)
    }
  }

  async function handleQuitar() {
    if (!documento) return
    Alert.alert(
      'Quitar documento',
      '¿Seguro que quieres quitar el archivo, el monto y marcarlo como pendiente?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Quitar',
          style: 'destructive',
          onPress: async () => {
            setQuitando(true)
            const { error } = await quitarDocumento(documento.id)
            setQuitando(false)
            if (error) { Alert.alert('Error', error); return }
            setDocumento(null)
            setPrev(null)
            await refrescarStore()
          },
        },
      ]
    )
  }

  async function guardarMonto() {
    if (!documento) return
    const montoNum = montoEdit.trim() ? parseFloat(montoEdit.replace(',', '.')) : null
    const { datos, error } = await actualizarMonto(documento.id, montoNum)
    if (error) { Alert.alert('Error', error); return }
    if (datos) setDocumento(datos)
    setEditando(false)
    await refrescarStore()
  }

  const colorEstado = COLORES_ESTADO[documento?.estado ?? 'pendiente']
  const esPendiente = !documento || documento.estado === 'pendiente'

  return (
    <View style={{ flex: 1 }}>
      <View style={estilos.scroll}>
        <View style={[estilos.encabezado, { borderLeftColor: categoria.color }]}>
          <Text style={estilos.tituloCat}>{categoria.etiqueta}</Text>
          <Text style={estilos.periodo}>{etiquetaMes}</Text>
          <View style={[estilos.badgeEstado, { backgroundColor: `${colorEstado}22` }]}>
            <View style={[estilos.puntito, { backgroundColor: colorEstado }]} />
            <Text style={[estilos.textoEstado, { color: colorEstado }]}>
              {esPendiente ? 'Pendiente' : 'Subido'}
            </Text>
          </View>
        </View>

        {esPendiente && (
          <View style={estilos.seccion}>
            <Text style={estilos.etiquetaCampo}>Monto (opcional)</Text>
            <TextInput
              style={estilos.inputMonto}
              placeholder="$ 0"
              placeholderTextColor={colores.textoSecundario}
              value={monto}
              onChangeText={setMonto}
              keyboardType="decimal-pad"
            />
          </View>
        )}

        {!esPendiente && (
          <View style={estilos.seccion}>
            <Text style={estilos.etiquetaCampo}>Monto registrado</Text>
            {editandoMonto ? (
              <View style={estilos.filaMontoEditor}>
                <TextInput
                  style={[estilos.inputMonto, { flex: 1 }]}
                  placeholder="$ 0"
                  placeholderTextColor={colores.textoSecundario}
                  value={montoEdit}
                  onChangeText={setMontoEdit}
                  keyboardType="decimal-pad"
                  autoFocus
                />
                <TouchableOpacity style={estilos.botonConfirmar} onPress={guardarMonto} activeOpacity={0.7}>
                  <Text style={estilos.textoConfirmar}>✓</Text>
                </TouchableOpacity>
                <TouchableOpacity style={estilos.botonCancelar} onPress={() => setEditando(false)} activeOpacity={0.7}>
                  <Text style={estilos.textoCancelar}>✕</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={estilos.filaMontoMostrar}
                onPress={() => { setMontoEdit(documento?.monto != null ? String(documento.monto) : ''); setEditando(true) }}
                activeOpacity={0.7}
              >
                <Text style={estilos.montoGuardado}>
                  {documento?.monto != null ? `$${documento.monto.toLocaleString('es-CL')}` : 'Sin monto'}
                </Text>
                <Text style={estilos.iconoLapiz}>✏️</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {previsualizacion && (
          <View style={estilos.seccion}>
            <Text style={estilos.etiquetaCampo}>Documento</Text>
            <View style={estilos.contenedorImagen}>
              {previsualizacion.toLowerCase().includes('.pdf') ? (
                <View style={estilos.placeholderPDF}>
                  <Text style={estilos.iconoPDF}>📄</Text>
                  <Text style={estilos.textoPDF}>Archivo PDF</Text>
                </View>
              ) : (
                <TouchableOpacity activeOpacity={0.9} onPress={() => setImagenAmpliada(true)}>
                  <Image
                    key={previsualizacion}
                    source={{ uri: previsualizacion }}
                    style={estilos.imagen}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        <View style={estilos.seccionBotones}>
          {(esPendiente || documento) && (
            <View style={estilos.filaUpload}>
              <TouchableOpacity
                style={[estilos.botonUpload, { backgroundColor: colores.fondo, borderWidth: 1, borderColor: colores.borde }]}
                onPress={abrirArchivos}
                activeOpacity={0.8}
              >
                <Text style={estilos.iconoUpload}>📎</Text>
                <Text style={[estilos.labelUpload, { color: colores.textoPrimario }]}>{documento ? 'Reemplazar' : 'Archivo'}</Text>
                <Text style={[estilos.sublabelUpload, { color: colores.textoSecundario }]}>{documento ? 'con archivo' : 'PDF o imagen'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={estilos.botonUpload} onPress={abrirCamara} activeOpacity={0.8}>
                <Text style={estilos.iconoUpload}>📷</Text>
                <Text style={estilos.labelUpload}>{documento ? 'Reemplazar' : 'Cámara'}</Text>
                <Text style={estilos.sublabelUpload}>{documento ? 'con cámara' : 'Tomar foto'}</Text>
              </TouchableOpacity>
            </View>
          )}

          {!esPendiente && (
            <TouchableOpacity
              style={[estilos.botonQuitar, { borderColor: colores.error }]}
              onPress={handleQuitar}
              disabled={quitando}
              activeOpacity={0.8}
            >
              {quitando
                ? <ActivityIndicator color={colores.error} size="small" />
                : <Text style={[estilos.textoQuitar, { color: colores.error }]}>🗑️  Quitar documento</Text>
              }
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Modal visible={imagenAmpliada} transparent animationType="fade" onRequestClose={() => setImagenAmpliada(false)}>
        <StatusBar hidden />
        <View style={estilos.modalOverlay}>
          <TouchableOpacity style={estilos.modalCerrar} onPress={() => setImagenAmpliada(false)} activeOpacity={0.8}>
            <Text style={estilos.modalCerrarTexto}>✕</Text>
          </TouchableOpacity>
          {previsualizacion && (
            <Image
              source={{ uri: previsualizacion }}
              style={estilos.imagenAmpliada}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>

      {subiendo && (
        <View style={estilos.overlaySubida}>
          <View style={[estilos.overlaySubidaCard, { backgroundColor: colores.superficie }]}>
            <ActivityIndicator color={colores.acento} size="large" />
            <Text style={[estilos.textoSubiendo, { color: colores.textoPrimario }]}>Subiendo documento...</Text>
          </View>
        </View>
      )}
    </View>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    scroll:             { padding: ESPACIADO.lg, gap: ESPACIADO.lg, paddingBottom: ESPACIADO.xxl },
    encabezado:         { borderLeftWidth: 4, paddingLeft: ESPACIADO.md, gap: ESPACIADO.xs },
    tituloCat:          { fontSize: FUENTE.xl, fontWeight: '700', fontStyle: 'italic', color: c.textoPrimario },
    periodo:            { fontSize: FUENTE.sm, color: c.textoSecundario, textTransform: 'capitalize' },
    badgeEstado:        { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: ESPACIADO.sm, paddingVertical: 4, borderRadius: RADIO.full, marginTop: ESPACIADO.xs },
    puntito:            { width: 6, height: 6, borderRadius: 3 },
    textoEstado:        { fontSize: FUENTE.xs, fontWeight: '600' },
    seccion:            { gap: ESPACIADO.sm },
    etiquetaCampo:      { fontSize: FUENTE.sm, color: c.textoSecundario, fontWeight: '500' },
    inputMonto:         { backgroundColor: c.fondo, borderRadius: RADIO.md, padding: ESPACIADO.md, fontSize: FUENTE.lg, color: c.textoPrimario, borderWidth: 1, borderColor: c.borde },
    montoGuardado:      { fontSize: FUENTE.xxl, fontWeight: '700', color: c.textoPrimario },
    filaMontoMostrar:   { flexDirection: 'row', alignItems: 'center', gap: ESPACIADO.sm },
    botonLapiz:         { padding: 4 },
    iconoLapiz:         { fontSize: 16, transform: [{ scaleX: -1 }] },
    filaMontoEditor:    { flexDirection: 'row', alignItems: 'center', gap: ESPACIADO.sm },
    botonConfirmar:     { backgroundColor: c.acento, borderRadius: RADIO.md, paddingHorizontal: ESPACIADO.md, paddingVertical: ESPACIADO.sm },
    textoConfirmar:     { color: c.blanco, fontSize: FUENTE.md, fontWeight: '700' },
    botonCancelar:      { backgroundColor: c.superficie, borderRadius: RADIO.md, paddingHorizontal: ESPACIADO.md, paddingVertical: ESPACIADO.sm, borderWidth: 1, borderColor: c.borde },
    textoCancelar:      { color: c.textoSecundario, fontSize: FUENTE.md, fontWeight: '700' },
    contenedorImagen:   { borderRadius: RADIO.lg, backgroundColor: c.superficie },
    imagen:             { width: '100%', height: 200, borderRadius: RADIO.lg },
    placeholderPDF:     { height: 120, alignItems: 'center', justifyContent: 'center', gap: ESPACIADO.sm },
    iconoPDF:           { fontSize: 40 },
    textoPDF:           { fontSize: FUENTE.sm, color: c.textoSecundario },
    seccionBotones:     { gap: ESPACIADO.sm, marginTop: ESPACIADO.sm },
    filaUpload:         { flexDirection: 'row', gap: ESPACIADO.sm },
    botonUpload:        { flex: 1, backgroundColor: c.acento, borderRadius: RADIO.lg, padding: ESPACIADO.md, alignItems: 'center', gap: 4, paddingVertical: 22 },
    iconoUpload:        { fontSize: 30 },
    labelUpload:        { color: c.blanco, fontSize: FUENTE.sm, fontWeight: '700' },
    sublabelUpload:     { color: `${c.blanco}BB`, fontSize: FUENTE.xs },
    overlaySubida:      { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
    overlaySubidaCard:  { borderRadius: RADIO.lg, padding: ESPACIADO.xl, alignItems: 'center', gap: ESPACIADO.md, minWidth: 160 },
    textoSubiendo:      { fontSize: FUENTE.md, fontWeight: '500' },
    modalOverlay:       { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
    imagenAmpliada:     { width: Dimensions.get('window').width, height: Dimensions.get('window').height },
    modalCerrar:        { position: 'absolute', top: 48, right: 20, zIndex: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: RADIO.full, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    modalCerrarTexto:   { color: '#fff', fontSize: FUENTE.md, fontWeight: '700' },
    botonQuitar:        { borderRadius: RADIO.md, borderWidth: 1, padding: ESPACIADO.md, alignItems: 'center', justifyContent: 'center' },
    textoQuitar:        { fontSize: FUENTE.sm, fontWeight: '600' },
  })
}
