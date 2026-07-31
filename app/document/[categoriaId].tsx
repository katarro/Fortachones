import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, TextInput, ScrollView, Image, Platform,
} from 'react-native'
import { useLocalSearchParams, router } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import * as DocumentPicker from 'expo-document-picker'
import { SafeAreaView } from 'react-native-safe-area-context'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useAuthStore } from '../../src/features/auth/authStore'
import { useDocumentStore } from '../../src/features/documents/documentStore'
import {
  obtenerDocumentosMes,
  subirDocumento,
  marcarComoPagado,
  eliminarDocumento,
} from '../../src/features/documents/documentService'
import { cancelarSiCompleto } from '../../src/features/notifications/notificationService'
import { construirRutaStorage } from '../../src/lib/insforge'
import {
  CATEGORIAS, COLORES_ESTADO,
  FUENTE, ESPACIADO, RADIO,
} from '../../src/lib/constants'
import { useThemeStore, type Colores } from '../../src/features/theme/themeStore'
import type { CategoriaId, Documento } from '../../src/types'

export default function PantallaCategoria() {
  const { categoriaId } = useLocalSearchParams<{ categoriaId: CategoriaId }>()
  const categoria = CATEGORIAS[categoriaId]

  const usuario    = useAuthStore((s) => s.usuario)
  const { mesActual, anioActual, categoriaDocumentos, setCategoriaDocumentos } = useDocumentStore()
  const { colores } = useThemeStore()
  const estilos     = useMemo(() => crearEstilos(colores), [colores])

  const [documento, setDocumento]   = useState<Documento | null>(null)
  const [monto, setMonto]           = useState('')
  const [cargando, setCargando]     = useState(false)
  const [subiendo, setSubiendo]     = useState(false)
  const [previsualizacion, setPrev] = useState<string | null>(null)

  const hogarId   = usuario?.perfil?.hogar_id
  const usuarioId = usuario?.id

  const etiquetaMes = format(
    new Date(anioActual, mesActual - 1),
    'MMMM yyyy',
    { locale: es }
  )

  useEffect(() => {
    const encontrado = categoriaDocumentos.find(
      (cd) => cd.categoria.id === categoriaId
    )
    setDocumento(encontrado?.documento ?? null)
    if (encontrado?.documento?.url_archivo) {
      setPrev(encontrado.documento.url_archivo)
    }
  }, [categoriaDocumentos, categoriaId])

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
    if (!permiso.granted) {
      Alert.alert('Permiso necesario', 'Habilita la cámara en ajustes')
      return
    }
    const resultado = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    })
    if (!resultado.canceled) {
      await procesarArchivo(resultado.assets[0].uri, 'jpg')
    }
  }

  async function abrirArchivos() {
    const resultado = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'application/pdf'],
      copyToCacheDirectory: true,
    })
    if (!resultado.canceled && resultado.assets[0]) {
      const archivo = resultado.assets[0]
      const ext = archivo.name.split('.').pop()?.toLowerCase() ?? 'pdf'
      await procesarArchivo(archivo.uri, ext)
    }
  }

  async function procesarArchivo(uri: string, extension: string) {
    if (!hogarId || !usuarioId) return

    setPrev(uri)
    setSubiendo(true)

    const montoNum = monto.trim() ? parseFloat(monto.replace(',', '.')) : undefined

    const { datos, error } = await subirDocumento({
      hogarId,
      usuarioId,
      categoriaId,
      mes:        mesActual,
      anio:       anioActual,
      uriArchivo: uri,
      extension,
      monto:      montoNum,
    })

    setSubiendo(false)

    if (error || !datos) {
      Alert.alert('Error', error ?? 'No se pudo subir el documento')
      return
    }

    setDocumento(datos)
    await refrescarStore()
  }

  async function handlePagado() {
    if (!documento) return
    setCargando(true)
    const { datos, error } = await marcarComoPagado(documento.id)
    setCargando(false)
    if (error) { Alert.alert('Error', error); return }
    setDocumento(datos)
    await refrescarStore()
  }

  async function handleEliminar() {
    if (!documento || !hogarId) return

    Alert.alert(
      'Eliminar documento',
      '¿Estás seguro? Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            setCargando(true)
            const ruta = construirRutaStorage({
              hogarId,
              anio:      anioActual,
              mes:       mesActual,
              categoria: categoriaId,
              extension: documento.url_archivo?.split('.').pop() ?? 'jpg',
            })
            const { error } = await eliminarDocumento({
              documentoId: documento.id,
              rutaStorage: ruta,
            })
            setCargando(false)
            if (error) { Alert.alert('Error', error); return }
            setDocumento(null)
            setPrev(null)
            await refrescarStore()
          },
        },
      ]
    )
  }

  const colorEstado = COLORES_ESTADO[documento?.estado ?? 'pendiente']
  const esPendiente = !documento || documento.estado === 'pendiente'
  const esPagado    = documento?.estado === 'pagado'

  return (
    <SafeAreaView style={estilos.contenedor} edges={['bottom']}>
      <ScrollView contentContainerStyle={estilos.scroll}>

        <View style={[estilos.encabezado, { borderLeftColor: categoria.color }]}>
          <Text style={estilos.tituloCat}>{categoria.etiqueta}</Text>
          <Text style={estilos.periodo}>{etiquetaMes}</Text>
          <View style={[estilos.badgeEstado, { backgroundColor: `${colorEstado}22` }]}>
            <View style={[estilos.puntito, { backgroundColor: colorEstado }]} />
            <Text style={[estilos.textoEstado, { color: colorEstado }]}>
              {esPendiente ? 'Pendiente' : documento?.estado === 'subido' ? 'Subido' : 'Pagado'}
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

        {documento?.monto != null && !esPendiente && (
          <View style={estilos.seccion}>
            <Text style={estilos.etiquetaCampo}>Monto registrado</Text>
            <Text style={estilos.montoGuardado}>
              ${documento.monto.toLocaleString('es-CL')}
            </Text>
          </View>
        )}

        {previsualizacion && (
          <View style={estilos.seccion}>
            <Text style={estilos.etiquetaCampo}>Documento</Text>
            <View style={estilos.contenedorImagen}>
              {previsualizacion.endsWith('.pdf') ? (
                <View style={estilos.placeholderPDF}>
                  <Text style={estilos.iconoPDF}>📄</Text>
                  <Text style={estilos.textoPDF}>Archivo PDF</Text>
                </View>
              ) : (
                <Image
                  source={{ uri: previsualizacion }}
                  style={estilos.imagen}
                  resizeMode="cover"
                />
              )}
            </View>
          </View>
        )}

        <View style={estilos.seccionBotones}>
          {(esPendiente || documento) && (
            <View style={estilos.filaUpload}>
              <TouchableOpacity style={estilos.botonUpload} onPress={abrirCamara} activeOpacity={0.8}>
                <Text style={estilos.iconoUpload}>📷</Text>
                <Text style={estilos.labelUpload}>{documento ? 'Reemplazar' : 'Cámara'}</Text>
                <Text style={estilos.sublabelUpload}>{documento ? 'con cámara' : 'Tomar foto'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[estilos.botonUpload, { backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.borde }]}
                onPress={abrirArchivos}
                activeOpacity={0.8}
              >
                <Text style={estilos.iconoUpload}>📎</Text>
                <Text style={[estilos.labelUpload, { color: colores.textoPrimario }]}>{documento ? 'Reemplazar' : 'Archivo'}</Text>
                <Text style={[estilos.sublabelUpload, { color: colores.textoSecundario }]}>{documento ? 'con archivo' : 'PDF o imagen'}</Text>
              </TouchableOpacity>
            </View>
          )}

          {documento && !esPagado && !esPendiente && (
            <TouchableOpacity
              style={[estilos.botonPrimario, { backgroundColor: colores.exito }]}
              onPress={handlePagado}
              disabled={cargando}
            >
              <Text style={estilos.textoBotonPrimario}>✓  Marcar como pagado</Text>
            </TouchableOpacity>
          )}

          {documento && (
            <TouchableOpacity
              style={estilos.botonEliminar}
              onPress={handleEliminar}
              disabled={cargando}
            >
              <Text style={estilos.textoEliminar}>Eliminar documento</Text>
            </TouchableOpacity>
          )}
        </View>

      </ScrollView>

      {subiendo && (
        <View style={estilos.overlaySubida}>
          <View style={[estilos.overlaySubidaCard, { backgroundColor: colores.superficie }]}>
            <ActivityIndicator color={colores.acento} size="large" />
            <Text style={[estilos.textoSubiendo, { color: colores.textoPrimario }]}>Subiendo documento...</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    contenedor:           { flex: 1, backgroundColor: c.fondo },
    scroll:               { padding: ESPACIADO.lg, gap: ESPACIADO.lg },
    encabezado:           { borderLeftWidth: 4, paddingLeft: ESPACIADO.md, gap: ESPACIADO.xs },
    tituloCat:            { fontSize: FUENTE.xl, fontWeight: '700', fontStyle: 'italic', color: c.textoPrimario },
    periodo:              { fontSize: FUENTE.sm, color: c.textoSecundario, textTransform: 'capitalize' },
    badgeEstado:          { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: ESPACIADO.sm, paddingVertical: 4, borderRadius: RADIO.full, marginTop: ESPACIADO.xs },
    puntito:              { width: 6, height: 6, borderRadius: 3 },
    textoEstado:          { fontSize: FUENTE.xs, fontWeight: '600' },
    seccion:              { gap: ESPACIADO.sm },
    etiquetaCampo:        { fontSize: FUENTE.sm, color: c.textoSecundario, fontWeight: '500' },
    inputMonto:           { backgroundColor: c.superficie, borderRadius: RADIO.md, padding: ESPACIADO.md, fontSize: FUENTE.lg, color: c.textoPrimario, borderWidth: 1, borderColor: c.borde },
    montoGuardado:        { fontSize: FUENTE.xxl, fontWeight: '700', color: c.textoPrimario },
    contenedorImagen:     { borderRadius: RADIO.lg, overflow: 'hidden', backgroundColor: c.superficie },
    imagen:               { width: '100%', height: 200 },
    placeholderPDF:       { height: 120, alignItems: 'center', justifyContent: 'center', gap: ESPACIADO.sm },
    iconoPDF:             { fontSize: 40 },
    textoPDF:             { fontSize: FUENTE.sm, color: c.textoSecundario },
    seccionBotones:       { gap: ESPACIADO.sm, marginTop: ESPACIADO.sm },
    filaUpload:           { flexDirection: 'row', gap: ESPACIADO.sm },
    botonUpload:          { flex: 1, backgroundColor: c.acento, borderRadius: RADIO.lg, padding: ESPACIADO.md, alignItems: 'center', gap: 4, paddingVertical: 22 },
    iconoUpload:          { fontSize: 30 },
    labelUpload:          { color: c.blanco, fontSize: FUENTE.sm, fontWeight: '700' },
    sublabelUpload:       { color: `${c.blanco}BB`, fontSize: FUENTE.xs },
    botonPrimario:        { backgroundColor: c.acento, borderRadius: RADIO.md, padding: ESPACIADO.md, alignItems: 'center' },
    textoBotonPrimario:   { color: c.blanco, fontSize: FUENTE.md, fontWeight: '600' },
    botonEliminar:        { padding: ESPACIADO.md, alignItems: 'center', marginTop: ESPACIADO.sm },
    textoEliminar:        { color: c.error, fontSize: FUENTE.sm, fontWeight: '500' },
    overlaySubida:        { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
    overlaySubidaCard:    { borderRadius: RADIO.lg, padding: ESPACIADO.xl, alignItems: 'center', gap: ESPACIADO.md, minWidth: 160 },
    textoSubiendo:        { fontSize: FUENTE.md, fontWeight: '500' },
  })
}
