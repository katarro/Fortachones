import { useEffect } from 'react'
import { Platform, View, ActivityIndicator } from 'react-native'
import { Stack, router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useAuthStore } from '../src/features/auth/authStore'
import { obtenerUsuarioActual, escucharCambiosAuth } from '../src/features/auth/authService'
import { solicitarPermisos, inicializarNotificaciones } from '../src/features/notifications/notificationService'
import { useThemeStore } from '../src/features/theme/themeStore'

export default function RootLayout() {
  const { setUsuario, setCargando, autenticado, cargando } = useAuthStore()
  const { colores, modo } = useThemeStore()

  useEffect(() => {
    inicializarNotificaciones()
    let unsubscribe: (() => void) | null = null

    async function inicializar() {
      setCargando(true)
      const usuario = await obtenerUsuarioActual()
      setUsuario(usuario)
      await solicitarPermisos()

      // Listener se configura DESPUÉS de restaurar la sesión para evitar que
      // un disparo inicial con null sobreescriba la sesión restaurada
      unsubscribe = escucharCambiosAuth((u) => setUsuario(u))
    }

    inicializar()

    return () => { unsubscribe?.() }
  }, [])

  useEffect(() => {
    if (cargando) return
    if (autenticado) {
      router.replace('/(tabs)')
    } else {
      router.replace('/(auth)/login')
    }
  }, [autenticado, cargando])

  if (cargando) {
    return (
      <View style={{ flex: 1, backgroundColor: colores.fondo, alignItems: 'center', justifyContent: 'center' }}>
        <StatusBar style={modo === 'dark' ? 'light' : 'dark'} />
        <ActivityIndicator color={colores.acento} size="large" />
      </View>
    )
  }

  return (
    <>
      <StatusBar style={modo === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }}>
        <Stack.Screen name="(auth)/login" />
        <Stack.Screen name="(auth)/register" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="document/[categoriaId]"
          options={{
            presentation: Platform.OS === 'web' ? undefined : 'modal',
            animation: 'slide_from_bottom',
            contentStyle: { backgroundColor: colores.fondo },
            headerShown: true,
            headerTitle: '💕 Documento',
            headerStyle: { backgroundColor: colores.superficie },
            headerTintColor: colores.textoPrimario,
          }}
        />
        <Stack.Screen
          name="sky-jump"
          options={{
            headerShown:  false,
            animation:    'slide_from_bottom',
            contentStyle: { backgroundColor: '#03000F' },
          }}
        />
      </Stack>
    </>
  )
}
