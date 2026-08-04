import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { CATEGORIAS, DIAS_RECORDATORIO } from '../../lib/constants'
import type { CategoriaId, ConfiguracionNotificacion } from '../../types'

// expo-notifications no funciona en Expo Go SDK 53+ — todas las llamadas van en try/catch

export function inicializarNotificaciones(): void {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert:  true,
        shouldPlaySound:  true,
        shouldSetBadge:   true,
        shouldShowBanner: true,
        shouldShowList:   true,
      }),
    })
  } catch {}
}

export async function solicitarPermisos(): Promise<boolean> {
  try {
    const { status: estadoActual } = await Notifications.getPermissionsAsync()
    if (estadoActual === 'granted') return true

    const { status } = await Notifications.requestPermissionsAsync()

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('recordatorios', {
        name: 'Recordatorios de boletas',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      })
    }

    return status === 'granted'
  } catch {
    return false
  }
}

export async function obtenerPushToken(): Promise<string | null> {
  try {
    const tienePermiso = await solicitarPermisos()
    if (!tienePermiso) return null
    const token = await Notifications.getExpoPushTokenAsync()
    return token.data
  } catch {
    return null
  }
}

export async function programarRecordatoriosMes(params: {
  categoriasPendientes: CategoriaId[]
  configuraciones: ConfiguracionNotificacion[]
  horaNotificacion: number
}): Promise<void> {
  try {
    const { categoriasPendientes, configuraciones, horaNotificacion } = params

    const categoriasHabilitadas = categoriasPendientes.filter((categoriaId) => {
      const config = configuraciones.find((c) => c.categoria === categoriaId)
      return config?.habilitado !== false
    })

    if (categoriasHabilitadas.length === 0) return

    const ahora       = new Date()
    const diaActual   = ahora.getDate()
    const mesActual   = ahora.getMonth()
    const anioActual  = ahora.getFullYear()

    for (const dia of DIAS_RECORDATORIO) {
      if (dia <= diaActual) continue

      const fechaDisparo = new Date(anioActual, mesActual, dia, horaNotificacion, 0, 0)

      const nombresCategoria = categoriasHabilitadas
        .map((id) => CATEGORIAS[id].etiqueta)
        .join(', ')

      const cuerpo =
        categoriasHabilitadas.length === 1
          ? `Aún no has subido: ${nombresCategoria}`
          : `Tienes ${categoriasHabilitadas.length} boletas pendientes: ${nombresCategoria}`

      await Notifications.scheduleNotificationAsync({
        identifier: `recordatorio-dia-${dia}`,
        content: {
          title: '📋 Boletas pendientes — Fortachones',
          body:  cuerpo,
          data:  { categoriasPendientes: categoriasHabilitadas },
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fechaDisparo,
        },
      })
    }
  } catch {}
}

export async function cancelarSiCompleto(
  pendientesRestantes: CategoriaId[]
): Promise<void> {
  try {
    if (pendientesRestantes.length === 0) {
      await Notifications.cancelAllScheduledNotificationsAsync()
      await enviarNotificacionComplecion()
    }
  } catch {}
}

async function enviarNotificacionComplecion(): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🎉 ¡Todo al día Mi amor!',
      body:  'Subimos todas las boletas del mes.\n¡A seguir Amandonos!',
      sound: true,
    },
    trigger: null,
  })
}

export async function cancelarTodosLosRecordatorios(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync()
  } catch {}
}

export async function notificarNuevaCompra(nombreItem: string): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('compras', {
        name: 'Lista de compras',
        importance: Notifications.AndroidImportance.DEFAULT,
        vibrationPattern: [0, 200],
      })
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: '❤️ Nueva cosita para el hogar',
        body: `"${nombreItem}" fue agregado a nuestra lista de compras 🏠✨`,
        sound: true,
        ...(Platform.OS === 'android' && { channelId: 'compras' }),
      },
      trigger: null,
    })
  } catch {}
}
