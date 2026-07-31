import { useState, useMemo } from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, KeyboardAvoidingView,
  Platform, ScrollView,
} from 'react-native'
import { router } from 'expo-router'
import { registrarUsuario } from '../../src/features/auth/authService'
import { insforge } from '../../src/lib/insforge'
import { useAuthStore } from '../../src/features/auth/authStore'
import { useThemeStore, type Colores } from '../../src/features/theme/themeStore'
import { FUENTE, ESPACIADO, RADIO } from '../../src/lib/constants'

type Paso = 'cuenta' | 'hogar'

export default function PantallaRegistro() {
  const [nombreCompleto, setNombreCompleto] = useState('')
  const [email, setEmail]                   = useState('')
  const [password, setPassword]             = useState('')
  const [confirmar, setConfirmar]           = useState('')

  const [nombreHogar, setNombreHogar]   = useState('')
  const [codigoHogar, setCodigoHogar]   = useState('')
  const [modoHogar, setModoHogar]       = useState<'crear' | 'unirse'>('crear')

  const [paso, setPaso]         = useState<Paso>('cuenta')
  const [error, setError]       = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  const setUsuario                    = useAuthStore((s) => s.setUsuario)
  const { colores, modo, toggleModo } = useThemeStore()
  const estilos                       = useMemo(() => crearEstilos(colores), [colores])

  async function handleSiguiente() {
    if (!nombreCompleto.trim() || !email.trim() || !password.trim()) {
      setError('Completa todos los campos')
      return
    }
    if (password !== confirmar) {
      setError('Las contraseñas no coinciden')
      return
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres')
      return
    }

    setError(null)
    setCargando(true)

    const { datos, error: errorReg } = await registrarUsuario({
      email,
      password,
      nombreCompleto,
    })

    setCargando(false)

    if (errorReg || !datos) {
      setError(errorReg ?? 'Error al registrar')
      return
    }

    setUsuario(datos)
    setPaso('hogar')
  }

  async function handleFinalizarRegistro() {
    setError(null)
    setCargando(true)

    const usuario = useAuthStore.getState().usuario
    if (!usuario) return

    try {
      if (modoHogar === 'crear') {
        if (!nombreHogar.trim()) {
          setError('Ingresa un nombre para el hogar')
          setCargando(false)
          return
        }

        const { data: hogar, error: errorHogar } = await insforge.database
          .from('hogares')
          .insert([{ nombre: nombreHogar, creado_por: usuario.id }])
          .select()
          .single()

        if (errorHogar || !hogar) throw new Error(errorHogar?.message)

        const { error: errorPerfil } = await insforge.database
          .from('perfiles')
          .update({ hogar_id: hogar.id })
          .eq('id', usuario.id)

        if (errorPerfil) throw new Error(errorPerfil.message)

        setUsuario({
          ...usuario,
          perfil: { ...usuario.perfil!, hogar_id: hogar.id },
        })

      } else {
        if (!codigoHogar.trim()) {
          setError('Ingresa el nombre del hogar')
          setCargando(false)
          return
        }

        const { data: hogares, error: errorBuscar } = await insforge.database
          .from('hogares')
          .select('*')
          .ilike('nombre', codigoHogar.trim())
          .limit(1)

        if (errorBuscar) throw new Error(errorBuscar.message)
        if (!hogares || hogares.length === 0) {
          setError('No se encontró un hogar con ese nombre')
          setCargando(false)
          return
        }

        const hogar = hogares[0]

        const { error: errorPerfil } = await insforge.database
          .from('perfiles')
          .update({ hogar_id: hogar.id })
          .eq('id', usuario.id)

        if (errorPerfil) throw new Error(errorPerfil.message)

        setUsuario({
          ...usuario,
          perfil: { ...usuario.perfil!, hogar_id: hogar.id },
        })
      }

      router.replace('/(tabs)')

    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setCargando(false)
    }
  }

  if (paso === 'cuenta') {
    return (
      <KeyboardAvoidingView
        style={estilos.contenedor}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableOpacity style={estilos.botonTema} onPress={toggleModo} activeOpacity={0.7}>
          <Text style={estilos.iconoTema}>{modo === 'dark' ? '☀️' : '🌙'}</Text>
        </TouchableOpacity>

        <ScrollView contentContainerStyle={estilos.scroll} keyboardShouldPersistTaps="handled">
          <View style={estilos.encabezado}>
            <Text style={estilos.decoracion}>✨</Text>
            <Text style={estilos.titulo}>Crear cuenta</Text>
            <Text style={estilos.subtitulo}>Paso 1 de 2 — Datos personales</Text>
          </View>

          <View style={estilos.formulario}>
            <TextInput
              style={estilos.input}
              placeholder="Nombre completo"
              placeholderTextColor={colores.textoSecundario}
              value={nombreCompleto}
              onChangeText={setNombreCompleto}
              autoCapitalize="words"
            />
            <TextInput
              style={estilos.input}
              placeholder="Correo electrónico"
              placeholderTextColor={colores.textoSecundario}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            <TextInput
              style={estilos.input}
              placeholder="Contraseña"
              placeholderTextColor={colores.textoSecundario}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            <TextInput
              style={estilos.input}
              placeholder="Confirmar contraseña"
              placeholderTextColor={colores.textoSecundario}
              value={confirmar}
              onChangeText={setConfirmar}
              secureTextEntry
            />

            {error && <Text style={estilos.textoError}>{error}</Text>}

            <TouchableOpacity
              style={[estilos.boton, cargando && estilos.botonDeshabilitado]}
              onPress={handleSiguiente}
              disabled={cargando}
              activeOpacity={0.8}
            >
              {cargando
                ? <ActivityIndicator color={colores.blanco} />
                : <Text style={estilos.textoBoton}>Siguiente →</Text>
              }
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={() => router.back()} style={estilos.pie}>
            <Text style={estilos.textoPie}>
              ¿Ya tienes cuenta? <Text style={estilos.enlacePie}>Inicia sesión</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    )
  }

  return (
    <KeyboardAvoidingView
      style={estilos.contenedor}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={estilos.scroll} keyboardShouldPersistTaps="handled">
        <View style={estilos.encabezado}>
          <Text style={estilos.decoracion}>🏡</Text>
          <Text style={estilos.titulo}>Nuestro hogar</Text>
          <Text style={estilos.subtitulo}>Paso 2 de 2 — Configurar hogar</Text>
        </View>

        <View style={estilos.selectorModo}>
          <TouchableOpacity
            style={[estilos.botonModo, modoHogar === 'crear' && estilos.botonModoActivo]}
            onPress={() => { setModoHogar('crear'); setError(null) }}
          >
            <Text style={[estilos.textoModo, modoHogar === 'crear' && estilos.textoModoActivo]}>
              Crear hogar
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[estilos.botonModo, modoHogar === 'unirse' && estilos.botonModoActivo]}
            onPress={() => { setModoHogar('unirse'); setError(null) }}
          >
            <Text style={[estilos.textoModo, modoHogar === 'unirse' && estilos.textoModoActivo]}>
              Unirse a uno
            </Text>
          </TouchableOpacity>
        </View>

        <View style={estilos.formulario}>
          {modoHogar === 'crear' ? (
            <>
              <Text style={estilos.descripcion}>
                Crea un hogar y comparte el nombre con tu pareja para que se una. 💕
              </Text>
              <TextInput
                style={estilos.input}
                placeholder="Nombre del hogar (ej: Los Fortachones)"
                placeholderTextColor={colores.textoSecundario}
                value={nombreHogar}
                onChangeText={setNombreHogar}
                autoCapitalize="words"
              />
            </>
          ) : (
            <>
              <Text style={estilos.descripcion}>
                Ingresa el nombre exacto del hogar al que te invitaron. 🏡
              </Text>
              <TextInput
                style={estilos.input}
                placeholder="Nombre del hogar"
                placeholderTextColor={colores.textoSecundario}
                value={codigoHogar}
                onChangeText={setCodigoHogar}
                autoCapitalize="words"
              />
            </>
          )}

          {error && <Text style={estilos.textoError}>{error}</Text>}

          <TouchableOpacity
            style={[estilos.boton, cargando && estilos.botonDeshabilitado]}
            onPress={handleFinalizarRegistro}
            disabled={cargando}
            activeOpacity={0.8}
          >
            {cargando
              ? <ActivityIndicator color={colores.blanco} />
              : <Text style={estilos.textoBoton}>Comenzar juntos ❤️</Text>
            }
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    contenedor:         { flex: 1, backgroundColor: c.fondo },
    botonTema:          { position: 'absolute', top: 56, right: ESPACIADO.lg, zIndex: 10, width: 40, height: 40, borderRadius: 20, backgroundColor: c.superficie, alignItems: 'center', justifyContent: 'center' },
    iconoTema:          { fontSize: 20 },
    scroll:             { flexGrow: 1, paddingHorizontal: ESPACIADO.lg, justifyContent: 'center', gap: ESPACIADO.xl, paddingVertical: ESPACIADO.xxl },
    encabezado:         { alignItems: 'center', gap: ESPACIADO.sm },
    decoracion:         { fontSize: 44 },
    titulo:             { fontSize: FUENTE.xxl, fontWeight: '700', fontStyle: 'italic', color: c.textoPrimario },
    subtitulo:          { fontSize: FUENTE.sm, fontStyle: 'italic', color: c.textoSecundario },
    descripcion:        { fontSize: FUENTE.sm, color: c.textoSecundario, textAlign: 'center', lineHeight: 20 },
    formulario:         { gap: ESPACIADO.md },
    input:              { backgroundColor: c.superficie, borderRadius: RADIO.md, padding: ESPACIADO.md, fontSize: FUENTE.md, color: c.textoPrimario, borderWidth: 1, borderColor: c.borde },
    textoError:         { color: c.error, fontSize: FUENTE.sm, textAlign: 'center' },
    boton:              { backgroundColor: c.acento, borderRadius: RADIO.md, padding: ESPACIADO.md, alignItems: 'center', marginTop: ESPACIADO.sm },
    botonDeshabilitado: { opacity: 0.6 },
    textoBoton:         { color: c.blanco, fontSize: FUENTE.md, fontWeight: '600' },
    pie:                { alignItems: 'center' },
    textoPie:           { color: c.textoSecundario, fontSize: FUENTE.sm },
    enlacePie:          { color: c.acento, fontWeight: '600' },
    selectorModo:       { flexDirection: 'row', backgroundColor: c.superficie, borderRadius: RADIO.lg, padding: 4, gap: 4 },
    botonModo:          { flex: 1, paddingVertical: ESPACIADO.sm, alignItems: 'center', borderRadius: RADIO.md },
    botonModoActivo:    { backgroundColor: c.acento },
    textoModo:          { fontSize: FUENTE.sm, color: c.textoSecundario, fontWeight: '500' },
    textoModoActivo:    { color: c.blanco, fontWeight: '600' },
  })
}
