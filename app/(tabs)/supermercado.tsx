import { useState, useMemo, useCallback } from 'react'
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert, Platform,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AnimatedTabScreen } from '../../src/components/ui/AnimatedTabScreen'
import { ContadorSupermercado } from '../../src/components/supermercado/ContadorSupermercado'
import { ItemSupermercadoCard } from '../../src/components/supermercado/ItemSupermercadoCard'
import { ModalAgregarItem } from '../../src/components/supermercado/ModalAgregarItem'
import { ModalEditarItem } from '../../src/components/supermercado/ModalEditarItem'
import { useSupermercado } from '../../src/features/supermercado/useSupermercado'
import { useThemeStore, type Colores } from '../../src/features/theme/themeStore'
import { useSidebarStore } from '../../src/features/ui/sidebarStore'
import { FUENTE, ESPACIADO, RADIO } from '../../src/lib/constants'
import type { ItemSupermercado, AsignadoA } from '../../src/types'
import type { FiltroContador } from '../../src/components/supermercado/ContadorSupermercado'

export default function PantallaSupermercado() {
  const { colores } = useThemeStore()
  const { abrir } = useSidebarStore()
  const {
    items, cargando, error, cargar,
    agregar, actualizar, asignar, toggleComprado, eliminar,
  } = useSupermercado()

  const [modalAgregar, setModalAgregar]                 = useState(false)
  const [itemEditando, setItemEditando]                 = useState<ItemSupermercado | null>(null)
  const [filtroActivo, setFiltroActivo]                 = useState<FiltroContador | null>(null)

  const handleFiltrar = useCallback((filtro: FiltroContador) => {
    setFiltroActivo((prev) => prev === filtro ? null : filtro)
  }, [])

  const itemsMostrados = useMemo(() => {
    if (!filtroActivo || filtroActivo === 'total') return items
    return items.filter((i) => i.asignado_a === filtroActivo)
  }, [items, filtroActivo])

  const handleEliminar = useCallback((id: string) => {
    const item = items.find((i) => i.id === id)
    const nombre = item?.nombre ?? 'este ítem'
    if (Platform.OS === 'web') {
      if (window.confirm(`¿Eliminar "${nombre}"?`)) eliminar(id)
      return
    }
    Alert.alert(
      'Eliminar ítem',
      `¿Eliminar "${nombre}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => eliminar(id) },
      ],
    )
  }, [items, eliminar])

  const handleAsignar = useCallback((id: string, asignadoA: AsignadoA | null) => {
    asignar(id, asignadoA)
  }, [asignar])

  const s = useMemo(() => crearEstilos(colores), [colores])

  return (
    <AnimatedTabScreen tabName="supermercado">
      <SafeAreaView style={s.contenedor}>

        {/* Encabezado */}
        <View style={s.encabezado}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.titulo}>Supermercado 🛒</Text>
            <Text style={s.subtitulo}>Desliza para asignar • Toca ✓ para marcar</Text>
          </View>
          <TouchableOpacity onPress={abrir} style={s.botonMenu} activeOpacity={0.7}>
            <Text style={[s.iconoMenu, { color: colores.textoPrimario }]}>☰</Text>
          </TouchableOpacity>
        </View>

        {/* Contador sticky */}
        <ContadorSupermercado items={items} colores={colores} filtroActivo={filtroActivo} onFiltrar={handleFiltrar} />

        {/* Lista */}
        {cargando && items.length === 0 ? (
          <View style={s.centro}>
            <ActivityIndicator size="large" color={colores.acento} />
          </View>
        ) : error ? (
          <View style={s.centro}>
            <Text style={s.iconoVacio}>⚠️</Text>
            <Text style={s.textoVacio}>Error al cargar la lista</Text>
            <TouchableOpacity
              style={[s.botonReintentar, { backgroundColor: colores.acento }]}
              onPress={cargar}
              activeOpacity={0.8}
            >
              <Text style={{ color: colores.blanco, fontWeight: '600', fontSize: FUENTE.sm }}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : items.length === 0 ? (
          <View style={s.centro}>
            <Text style={s.iconoVacio}>🥦</Text>
            <Text style={s.textoVacio}>La lista está vacía</Text>
            <Text style={s.subtextoVacio}>Toca + para agregar el primer ítem</Text>
          </View>
        ) : (
          <FlatList
            data={itemsMostrados}
            keyExtractor={(i) => i.id}
            contentContainerStyle={s.lista}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <ItemSupermercadoCard
                item={item}
                colores={colores}
                onToggleComprado={toggleComprado}
                onAsignar={handleAsignar}
                onEditar={setItemEditando}
                onEliminar={handleEliminar}
              />
            )}
          />
        )}

        {/* FAB */}
        <TouchableOpacity
          style={s.fab}
          onPress={() => setModalAgregar(true)}
          activeOpacity={0.85}
        >
          <Text style={s.fabTexto}>+</Text>
        </TouchableOpacity>
      </SafeAreaView>

      <ModalAgregarItem
        visible={modalAgregar}
        colores={colores}
        onCerrar={() => setModalAgregar(false)}
        onGuardar={agregar}
      />

      <ModalEditarItem
        item={itemEditando}
        colores={colores}
        onCerrar={() => setItemEditando(null)}
        onGuardar={actualizar}
      />

    </AnimatedTabScreen>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    contenedor: { flex: 1, backgroundColor: c.fondo },
    encabezado: {
      paddingHorizontal: ESPACIADO.lg,
      paddingTop:        ESPACIADO.md,
      paddingBottom:     ESPACIADO.sm,
      flexDirection:     'row',
      alignItems:        'flex-start',
    },
    botonMenu: {
      width:           40,
      height:          40,
      borderRadius:    20,
      backgroundColor: c.superficie,
      alignItems:      'center',
      justifyContent:  'center',
      marginLeft:      ESPACIADO.sm,
    },
    iconoMenu: { fontSize: 20 },
    titulo:    { fontSize: FUENTE.xl, fontWeight: '700', fontStyle: 'italic', color: c.textoPrimario },
    subtitulo: { fontSize: FUENTE.xs, color: c.textoSecundario },

    lista:  { padding: ESPACIADO.md, paddingBottom: 100 },
    centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: ESPACIADO.sm, paddingHorizontal: ESPACIADO.xl },

    iconoVacio:    { fontSize: 52 },
    textoVacio:    { fontSize: FUENTE.lg, fontWeight: '600', color: c.textoPrimario },
    subtextoVacio: { fontSize: FUENTE.sm, color: c.textoSecundario, textAlign: 'center' },

    botonReintentar: {
      paddingHorizontal: ESPACIADO.lg,
      paddingVertical:   ESPACIADO.sm,
      borderRadius:      RADIO.md,
      marginTop:         ESPACIADO.xs,
    },

    fab: {
      position:      'absolute',
      bottom:        24,
      right:         24,
      width:         56,
      height:        56,
      borderRadius:  28,
      backgroundColor: c.acento,
      alignItems:    'center',
      justifyContent: 'center',
      elevation:     4,
      shadowColor:   '#000',
      shadowOffset:  { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius:  4,
    },
    fabTexto: { fontSize: 28, color: c.blanco, lineHeight: 32, marginTop: -2 },
  })
}
