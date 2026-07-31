import { useState, useMemo, useRef, useEffect } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, Animated, Dimensions,
} from 'react-native'
import { router } from 'expo-router'
import { iniciarSesion } from '../../src/features/auth/authService'
import { useAuthStore } from '../../src/features/auth/authStore'
import { useThemeStore, type Colores } from '../../src/features/theme/themeStore'
import { FUENTE, ESPACIADO, RADIO } from '../../src/lib/constants'

const { width: ANCHO_PANTALLA, height: ALTO_PANTALLA } = Dimensions.get('window')
const ALTO_ZONA = ALTO_PANTALLA / 3

function LluviaCorazones() {
  const corazones = useRef(
    Array.from({ length: 14 }, (_, i) => ({
      id: i,
      x: Math.random() * (ANCHO_PANTALLA - 32),
      delay: i * 320 + Math.random() * 150,
      duracion: 2300 + Math.random() * 2000,
      tamaño: 13 + Math.random() * 17,
      animY: new Animated.Value(-40),
      animOpacity: new Animated.Value(0),
    }))
  ).current

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []

    corazones.forEach(({ animY, animOpacity, delay, duracion }) => {
      const animar = () => {
        animY.setValue(-40)
        animOpacity.setValue(0)
        Animated.parallel([
          Animated.timing(animY, {
            toValue: ALTO_ZONA + 40,
            duration: duracion,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(animOpacity, {
              toValue: 0.88,
              duration: 300,
              useNativeDriver: true,
            }),
            Animated.timing(animOpacity, {
              toValue: 0,
              duration: 450,
              delay: duracion - 750,
              useNativeDriver: true,
            }),
          ]),
        ]).start(({ finished }) => {
          if (finished) animar()
        })
      }

      const t = setTimeout(animar, delay)
      timers.push(t)
    })

    return () => {
      timers.forEach(clearTimeout)
      corazones.forEach(({ animY, animOpacity }) => {
        animY.stopAnimation()
        animOpacity.stopAnimation()
      })
    }
  }, [])

  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: ALTO_ZONA,
        overflow: 'hidden',
      }}
      pointerEvents="none"
    >
      {corazones.map(({ id, x, animY, animOpacity, tamaño }) => (
        <Animated.Text
          key={id}
          style={{
            position: 'absolute',
            left: x,
            fontSize: tamaño,
            transform: [{ translateY: animY }],
            opacity: animOpacity,
          }}
        >
          ❤️
        </Animated.Text>
      ))}
    </View>
  )
}

export default function PantallaLogin() {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  const setUsuario  = useAuthStore((s) => s.setUsuario)
  const { colores } = useThemeStore()
  const estilos     = useMemo(() => crearEstilos(colores), [colores])

  async function handleLogin() {
    if (!email.trim() || !password.trim()) {
      setError('Completa todos los campos')
      return
    }
    setError(null)
    setCargando(true)
    const { datos, error: errorLogin } = await iniciarSesion({ email, password })
    setCargando(false)
    if (errorLogin || !datos) {
      setError(errorLogin ?? 'Error al iniciar sesión')
      return
    }
    setUsuario(datos)
    router.replace('/(tabs)')
  }

  return (
    <KeyboardAvoidingView
      style={estilos.contenedor}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <LluviaCorazones />
      <View style={estilos.contenido}>
        <View style={estilos.encabezado}>
          <Text style={estilos.decoracion}>👫</Text>
          <Text style={estilos.titulo}>Fortachones</Text>
          <Text style={estilos.subtitulo}>Nuestro hogar, siempre juntos ❤️</Text>
        </View>

        <View style={estilos.formulario}>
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
            autoComplete="password"
          />
          {error && <Text style={estilos.textoError}>{error}</Text>}
          <TouchableOpacity
            style={[estilos.boton, cargando && estilos.botonDeshabilitado]}
            onPress={handleLogin}
            disabled={cargando}
            activeOpacity={0.8}
          >
            {cargando
              ? <ActivityIndicator color={colores.blanco} />
              : <Text style={estilos.textoBoton}>Comenzar Amarnos ❤️</Text>
            }
          </TouchableOpacity>
        </View>

      </View>
    </KeyboardAvoidingView>
  )
}

function crearEstilos(c: Colores) {
  return StyleSheet.create({
    contenedor:         { flex: 1, backgroundColor: c.fondo },
    contenido:          { flex: 1, paddingHorizontal: ESPACIADO.lg, justifyContent: 'center', gap: ESPACIADO.xl },
    encabezado:         { alignItems: 'center', gap: ESPACIADO.sm },
    decoracion:         { fontSize: 52 },
    titulo:             { fontSize: FUENTE.display, fontWeight: '700', fontStyle: 'italic', color: c.textoPrimario, letterSpacing: -0.5 },
    subtitulo:          { fontSize: FUENTE.md, fontStyle: 'italic', color: c.textoSecundario },
    formulario:         { gap: ESPACIADO.md },
    input:              { backgroundColor: c.superficie, borderRadius: RADIO.md, padding: ESPACIADO.md, fontSize: FUENTE.md, color: c.textoPrimario, borderWidth: 1, borderColor: c.borde },
    textoError:         { color: c.error, fontSize: FUENTE.sm, textAlign: 'center' },
    boton:              { backgroundColor: c.acento, borderRadius: RADIO.md, padding: ESPACIADO.md, alignItems: 'center', marginTop: ESPACIADO.sm },
    botonDeshabilitado: { opacity: 0.6 },
    textoBoton:         { color: c.blanco, fontSize: FUENTE.md, fontWeight: '600' },
  })
}
