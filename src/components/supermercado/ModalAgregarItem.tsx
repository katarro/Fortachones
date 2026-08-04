import {
  Modal, View, Text, TextInput, TouchableOpacity,
  ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native'
import { useState, useCallback } from 'react'
import type { Colores } from '../../features/theme/themeStore'
import { FUENTE, ESPACIADO, RADIO } from '../../lib/constants'

interface Props {
  visible:   boolean
  colores:   Colores
  onCerrar:  () => void
  onGuardar: (params: { nombre: string; cantidad: number; unidad: string | null }) => Promise<{ error: string | null }>
}

export function ModalAgregarItem({ visible, colores, onCerrar, onGuardar }: Props) {
  const [nombre,    setNombre]    = useState('')
  const [cantidad,  setCantidad]  = useState('1')
  const [unidad,    setUnidad]    = useState('')
  const [guardando, setGuardando] = useState(false)
  const [errorMsg,  setErrorMsg]  = useState<string | null>(null)

  const reset = useCallback(() => {
    setNombre(''); setCantidad('1'); setUnidad(''); setErrorMsg(null)
  }, [])

  const cerrar = useCallback(() => { reset(); onCerrar() }, [reset, onCerrar])

  const handleGuardar = useCallback(async () => {
    if (!nombre.trim()) { setErrorMsg('El nombre es obligatorio'); return }
    const cantNum = parseInt(cantidad, 10)
    if (isNaN(cantNum) || cantNum < 1) { setErrorMsg('La cantidad debe ser al menos 1'); return }

    setGuardando(true)
    setErrorMsg(null)
    const { error } = await onGuardar({
      nombre,
      cantidad: cantNum,
      unidad:   unidad.trim() || null,
    })
    setGuardando(false)
    if (error) { setErrorMsg(error); return }
    cerrar()
  }, [nombre, cantidad, unidad, onGuardar, cerrar])

  const s = crearEstilos(colores)

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={cerrar}
    >
      <KeyboardAvoidingView
        style={[s.modal, { backgroundColor: colores.fondo }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={s.contenido}>
          <View style={s.encabezado}>
            <Text style={[s.titulo, { color: colores.textoPrimario }]}>Agregar ítem 🥦</Text>
            <TouchableOpacity onPress={cerrar}>
              <Text style={{ fontSize: 22, color: colores.textoSecundario }}>✕</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={[s.input, { backgroundColor: colores.superficie, color: colores.textoPrimario, borderColor: colores.borde }]}
            placeholder="Nombre del ítem *"
            placeholderTextColor={colores.textoSecundario}
            value={nombre}
            onChangeText={setNombre}
            autoCapitalize="sentences"
            autoFocus
          />

          <View style={s.fila}>
            <TextInput
              style={[s.input, s.inputCantidad, { backgroundColor: colores.superficie, color: colores.textoPrimario, borderColor: colores.borde }]}
              placeholder="Cant."
              placeholderTextColor={colores.textoSecundario}
              value={cantidad}
              onChangeText={setCantidad}
              keyboardType="numeric"
            />
            <TextInput
              style={[s.input, s.inputUnidad, { backgroundColor: colores.superficie, color: colores.textoPrimario, borderColor: colores.borde }]}
              placeholder="Unidad (kg, litros…)"
              placeholderTextColor={colores.textoSecundario}
              value={unidad}
              onChangeText={setUnidad}
              autoCapitalize="none"
            />
          </View>

          {errorMsg ? (
            <Text style={[s.error, { color: colores.error }]}>{errorMsg}</Text>
          ) : null}

          <TouchableOpacity
            style={[s.boton, { backgroundColor: colores.acento }, guardando && s.botonDeshabilitado]}
            onPress={handleGuardar}
            disabled={guardando}
            activeOpacity={0.85}
          >
            {guardando
              ? <ActivityIndicator color={colores.blanco} />
              : <Text style={[s.botonTexto, { color: colores.blanco }]}>Agregar a la lista</Text>
            }
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    modal:    { flex: 1 },
    contenido: { flex: 1, padding: ESPACIADO.lg, gap: ESPACIADO.md },
    encabezado: {
      flexDirection:  'row',
      justifyContent: 'space-between',
      alignItems:     'center',
      marginBottom:   ESPACIADO.xs,
    },
    titulo:   { fontSize: FUENTE.xl, fontWeight: '700', fontStyle: 'italic' },
    input:    { borderRadius: RADIO.md, padding: ESPACIADO.md, fontSize: FUENTE.md, borderWidth: 1 },
    fila:     { flexDirection: 'row', gap: ESPACIADO.sm },
    inputCantidad: { width: 72 },
    inputUnidad:   { flex: 1 },
    error:    { fontSize: FUENTE.sm, textAlign: 'center' },
    boton:    { borderRadius: RADIO.md, padding: ESPACIADO.md, alignItems: 'center', marginTop: ESPACIADO.xs },
    botonDeshabilitado: { opacity: 0.6 },
    botonTexto: { fontSize: FUENTE.md, fontWeight: '600' },
  })
}
