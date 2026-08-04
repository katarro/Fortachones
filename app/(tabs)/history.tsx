import { useState, useEffect, useMemo } from 'react'
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator,
} from 'react-native'
import { useTabNavStore } from '../../src/features/nav/tabNavStore'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AnimatedTabScreen } from '../../src/components/ui/AnimatedTabScreen'
import { Skeleton } from '../../src/components/ui/Skeleton'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useAuthStore } from '../../src/features/auth/authStore'
import { useDocumentStore } from '../../src/features/documents/documentStore'
import { obtenerResumenAnual } from '../../src/features/documents/documentService'
import {
  LISTA_CATEGORIAS, COLORES_ESTADO, FUENTE, ESPACIADO, RADIO,
} from '../../src/lib/constants'
import { useThemeStore, type Colores } from '../../src/features/theme/themeStore'
import { useSidebarStore } from '../../src/features/ui/sidebarStore'
import type { Documento } from '../../src/types'

interface ResumenMes {
  mes: number
  anio: number
  documentos: Documento[]
  subidos: number
}

function FilaMes({
  resumen,
  onPress,
  colores,
}: {
  resumen: ResumenMes
  onPress: () => void
  colores: Colores
}) {
  const estilos = useMemo(() => crearEstilosFila(colores), [colores])
  const etiquetaMes = format(
    new Date(resumen.anio, resumen.mes - 1),
    'MMMM yyyy',
    { locale: es }
  )
  const total    = LISTA_CATEGORIAS.length
  const completo = resumen.subidos === total
  const pct      = resumen.subidos / total
  const bordeColor = completo ? colores.exito : pct >= 0.5 ? colores.advertencia : colores.error
  const totalMonto = resumen.documentos.reduce((acc, d) => acc + (d.monto ?? 0), 0)
  const hayMonto   = resumen.documentos.some((d) => d.monto != null)

  return (
    <TouchableOpacity
      style={[estilos.filaMes, { borderLeftColor: bordeColor }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={estilos.encabezadoFila}>
        <Text style={estilos.etiquetaMes}>{etiquetaMes}</Text>
        <View style={[estilos.badgeContador, { backgroundColor: `${bordeColor}22` }]}>
          <Text style={[estilos.contadorMes, { color: bordeColor }]}>
            {resumen.subidos}/{total}{completo ? ' ❤️' : ''}
          </Text>
        </View>
      </View>

      {hayMonto && (
        <Text style={estilos.montoTotal}>
          ${totalMonto.toLocaleString('es-CL')}
        </Text>
      )}

      <View style={estilos.miniGrid}>
        {LISTA_CATEGORIAS.map((cat) => {
          const doc    = resumen.documentos.find((d) => d.categoria === cat.id)
          const estado = doc?.estado ?? 'pendiente'
          return (
            <View key={cat.id} style={[estilos.miniChip, { borderLeftColor: COLORES_ESTADO[estado], borderLeftWidth: 2 }]}>
              <Text style={estilos.miniEtiqueta} numberOfLines={1}>{cat.etiqueta}</Text>
            </View>
          )
        })}
      </View>
    </TouchableOpacity>
  )
}

export default function PantallaHistorial() {
  const { colores } = useThemeStore()
  const { abrir } = useSidebarStore()
  const estilos              = useMemo(() => crearEstilos(colores), [colores])
  const usuario              = useAuthStore((s) => s.usuario)
  const { setPeriodoActual, ultimaActualizacion } = useDocumentStore()
  const hogarId              = usuario?.perfil?.hogar_id

  const anioActual = new Date().getFullYear()
  const [anioVista, setAnioVista] = useState(anioActual)
  const [resumenes, setResumenes] = useState<ResumenMes[]>([])
  const [cargando, setCargando]   = useState(false)

  useEffect(() => {
    cargarHistorial()
  }, [anioVista, hogarId, ultimaActualizacion])

  async function cargarHistorial() {
    if (!hogarId) return
    setCargando(true)
    const { datos, error } = await obtenerResumenAnual({ hogarId, anio: anioVista })
    setCargando(false)
    if (error || !datos) return

    const porMes = new Map<number, Documento[]>()
    datos.forEach((doc) => {
      const lista = porMes.get(doc.mes) ?? []
      lista.push(doc)
      porMes.set(doc.mes, lista)
    })

    const resultado: ResumenMes[] = Array.from(porMes.entries())
      .map(([mes, docs]) => ({
        mes,
        anio:       anioVista,
        documentos: docs,
        subidos:    docs.filter((d) => d.estado !== 'pendiente').length,
      }))
      .sort((a, b) => b.mes - a.mes)

    setResumenes(resultado)
  }

  function handleVerMes(resumen: ResumenMes) {
    setPeriodoActual(resumen.mes, resumen.anio)
    useTabNavStore.getState().requestTab(1)
  }

  return (
    <AnimatedTabScreen tabName="history">
    <SafeAreaView style={estilos.contenedor}>
      <View style={estilos.encabezado}>
        <Text style={estilos.titulo}>Historial 💌</Text>
        <TouchableOpacity onPress={abrir} style={estilos.botonTema} activeOpacity={0.7}>
          <Text style={[estilos.iconoTema, { color: colores.textoPrimario }]}>☰</Text>
        </TouchableOpacity>
      </View>

      <View style={estilos.selectorAnio}>
        <TouchableOpacity
          onPress={() => setAnioVista((a) => a - 1)}
          style={estilos.botonAnio}
        >
          <Text style={estilos.flechaAnio}>‹</Text>
        </TouchableOpacity>

        <Text style={estilos.textoAnio}>{anioVista}</Text>

        <TouchableOpacity
          onPress={() => setAnioVista((a) => a + 1)}
          disabled={anioVista >= anioActual}
          style={[estilos.botonAnio, anioVista >= anioActual && estilos.deshabilitado]}
        >
          <Text style={estilos.flechaAnio}>›</Text>
        </TouchableOpacity>
      </View>

      {cargando ? (
        <View style={{ padding: ESPACIADO.md, gap: ESPACIADO.md }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} height={130} borderRadius={RADIO.lg} />
          ))}
        </View>
      ) : resumenes.length === 0 ? (
        <View style={estilos.vacio}>
          <Text style={estilos.iconoVacio}>💌</Text>
          <Text style={estilos.textoVacio}>Sin registros en {anioVista}</Text>
          <Text style={estilos.subtextoVacio}>
            Los documentos que suban juntos aparecerán aquí ❤️
          </Text>
        </View>
      ) : (
        <FlatList
          data={resumenes}
          keyExtractor={(item) => `${item.anio}-${item.mes}`}
          contentContainerStyle={estilos.lista}
          renderItem={({ item }) => (
            <FilaMes
              resumen={item}
              onPress={() => handleVerMes(item)}
              colores={colores}
            />
          )}
        />
      )}
    </SafeAreaView>
    </AnimatedTabScreen>
  )
}

function crearEstilosFila(c: Colores) {
  return StyleSheet.create({
    filaMes:        { backgroundColor: c.superficie, borderRadius: RADIO.lg, padding: ESPACIADO.md, gap: ESPACIADO.md, borderLeftWidth: 4 },
    encabezadoFila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    etiquetaMes:    { fontSize: FUENTE.lg, fontWeight: '600', fontStyle: 'italic', color: c.textoPrimario, textTransform: 'capitalize', flex: 1 },
    badgeContador:  { borderRadius: RADIO.full, paddingHorizontal: 10, paddingVertical: 3, marginLeft: ESPACIADO.sm },
    contadorMes:    { fontSize: FUENTE.xs, fontWeight: '700' },
    montoTotal:     { fontSize: FUENTE.xxl, fontWeight: '700', color: c.textoPrimario },
    miniGrid:       { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIADO.xs },
    miniChip:       { paddingHorizontal: 8, paddingVertical: 4, backgroundColor: c.superficieAlt, borderRadius: RADIO.sm, width: '30%' },
    miniEtiqueta:   { fontSize: FUENTE.xs, color: c.textoSecundario },
  })
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    contenedor:    { flex: 1, backgroundColor: c.fondo },
    encabezado:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: ESPACIADO.lg, paddingTop: ESPACIADO.md, paddingBottom: ESPACIADO.sm },
    titulo:        { fontSize: FUENTE.xl, fontWeight: '700', fontStyle: 'italic', color: c.textoPrimario },
    botonTema:     { width: 40, height: 40, borderRadius: 20, backgroundColor: c.superficie, alignItems: 'center', justifyContent: 'center' },
    iconoTema:     { fontSize: 20 },
    selectorAnio:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: ESPACIADO.lg, paddingVertical: ESPACIADO.md, borderBottomWidth: 1, borderBottomColor: c.borde },
    botonAnio:     { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: c.superficie, borderRadius: RADIO.md },
    flechaAnio:    { fontSize: 22, color: c.textoPrimario, lineHeight: 26 },
    textoAnio:     { fontSize: FUENTE.xl, fontWeight: '700', color: c.textoPrimario },
    deshabilitado: { opacity: 0.3 },
    loader:        { marginTop: ESPACIADO.xxl },
    lista:         { padding: ESPACIADO.md, gap: ESPACIADO.md },
    vacio:         { flex: 1, alignItems: 'center', justifyContent: 'center', gap: ESPACIADO.md },
    iconoVacio:    { fontSize: 48 },
    textoVacio:    { fontSize: FUENTE.lg, fontWeight: '600', color: c.textoPrimario },
    subtextoVacio: { fontSize: FUENTE.sm, color: c.textoSecundario, textAlign: 'center' },
  })
}
