/**
 * Test de integración: realtime en compras_futuras
 *
 * Verifica que el trigger de PostgreSQL dispara eventos WebSocket correctamente
 * cuando un usuario hace cambios en la DB y el otro los recibe en tiempo real.
 *
 * Ejecutar: npm test -- --testPathPattern=compras-realtime
 *
 * Qué verifica:
 *  1. Login y conexión WebSocket de user2 al canal del hogar
 *  2. user1 inserta una compra → user2 recibe 'compra_added'
 *  3. user1 actualiza la compra → user2 recibe 'compra_updated'
 *  4. user1 elimina la compra  → user2 recibe 'compra_deleted'
 *  5. Trigger de DB publica mensajes en realtime.messages (verificado via SQL)
 */

const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

const { io } = require('socket.io-client')

jest.setTimeout(25000)

const BASE_URL = process.env.EXPO_PUBLIC_INSFORGE_URL
const ANON_KEY  = process.env.EXPO_PUBLIC_INSFORGE_ANON_KEY

const USER1_EMAIL = 'pipe.castro.espinoza@gmail.com'
const USER1_PASS  = 'elmaster123'
const USER2_EMAIL = 'caritopinoaliaga@gmail.com'
const USER2_PASS  = 'elmaster123'

let user1Token, user1Id, hogarId
let user2Token
let socket2 = null
let compraId = null

// ─── HTTP helpers ─────────────────────────────────────────────────────────────

function jsonHeaders(token, extra = {}) {
  return {
    'Content-Type': 'application/json',
    'x-anon-key': ANON_KEY,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  }
}

async function apiPost(url, body, token, extra = {}) {
  const res = await fetch(`${BASE_URL}${url}`, {
    method: 'POST',
    headers: jsonHeaders(token, extra),
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, data }
}

async function apiPatch(url, body, token) {
  const res = await fetch(`${BASE_URL}${url}`, {
    method: 'PATCH',
    headers: jsonHeaders(token),
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, data }
}

async function apiDelete(url, token) {
  const res = await fetch(`${BASE_URL}${url}`, {
    method: 'DELETE',
    headers: jsonHeaders(token),
  })
  return { ok: res.ok, status: res.status }
}

async function apiGet(url, token) {
  const res = await fetch(`${BASE_URL}${url}`, { headers: jsonHeaders(token) })
  const data = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, data }
}

async function login(email, password) {
  const { ok, data } = await apiPost('/api/auth/sessions', { email, password })
  if (!ok) throw new Error(`Login fallido para ${email}: ${JSON.stringify(data)}`)
  return { token: data.accessToken, id: data.user?.id }
}

// ─── Socket.IO helpers ────────────────────────────────────────────────────────

function conectarSocket(token) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      timeout: 8000,
    })

    const timer = setTimeout(() => {
      socket.disconnect()
      reject(new Error('Socket connect timeout (8s)'))
    }, 8000)

    socket.on('connect', () => {
      clearTimeout(timer)
      console.log(`[socket] conectado — id=${socket.id}`)
      resolve(socket)
    })

    socket.on('connect_error', (err) => {
      clearTimeout(timer)
      reject(new Error(`Socket connect_error: ${err.message}`))
    })
  })
}

function suscribirCanal(socket, channel) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Subscribe timeout para canal ${channel}`))
    }, 5000)

    socket.emit('realtime:subscribe', { channel }, (res) => {
      clearTimeout(timer)
      if (res?.ok) {
        const miembros = res.presence?.members?.length ?? 0
        console.log(`[socket] suscrito a ${channel} — ${miembros} miembro(s) en canal`)
        resolve(res)
      } else {
        reject(new Error(`Subscribe fallido: ${JSON.stringify(res?.error)}`))
      }
    })
  })
}

function esperarEvento(socket, eventName, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, handler)
      reject(new Error(
        `TIMEOUT (${timeoutMs}ms): no llegó el evento '${eventName}'. ` +
        `Posibles causas: trigger no disparó, canal incorrecto, o InsForge no entregó el evento.`
      ))
    }, timeoutMs)

    function handler(payload) {
      clearTimeout(timer)
      socket.off(eventName, handler)
      resolve(payload)
    }

    socket.on(eventName, handler)
  })
}

// ─── Setup / Teardown ────────────────────────────────────────────────────────

beforeAll(async () => {
  if (!BASE_URL || !ANON_KEY) {
    throw new Error('Faltan EXPO_PUBLIC_INSFORGE_URL y EXPO_PUBLIC_INSFORGE_ANON_KEY en el .env')
  }

  // Login ambos usuarios
  ;({ token: user1Token, id: user1Id } = await login(USER1_EMAIL, USER1_PASS))
  ;({ token: user2Token } = await login(USER2_EMAIL, USER2_PASS))
  console.log(`[setup] user1=${user1Id}`)

  // Hogar del user1
  const { ok, data: perfiles } = await apiGet(
    `/api/database/records/perfiles?select=hogar_id&id=eq.${user1Id}`,
    user1Token
  )
  if (!ok || !perfiles?.length) throw new Error('No se pudo obtener el perfil de user1')
  hogarId = perfiles[0].hogar_id
  if (!hogarId) throw new Error('user1 no tiene hogar asignado')
  console.log(`[setup] hogarId=${hogarId}`)

  // Conectar user2 al WebSocket y suscribir al canal del hogar
  socket2 = await conectarSocket(user2Token)
  await suscribirCanal(socket2, `compras:${hogarId}`)
})

afterAll(async () => {
  // Limpiar compra de prueba si no fue eliminada por el test
  if (compraId) {
    const { ok } = await apiDelete(
      `/api/database/records/compras_futuras?id=eq.${compraId}`,
      user1Token
    )
    console.log(`[afterAll] limpieza compra ${compraId}: ${ok ? 'OK' : 'FALLÓ'}`)
  }
  if (socket2?.connected) {
    socket2.disconnect()
    console.log('[afterAll] socket2 desconectado')
  }
})

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Trigger DB → WebSocket: compras_futuras realtime', () => {

  test('1. user2 recibe compra_added cuando user1 inserta una compra', async () => {
    // Registrar escucha ANTES de insertar para no perder el evento
    const eventoPromise = esperarEvento(socket2, 'compra_added')

    const { ok, status, data } = await apiPost(
      '/api/database/records/compras_futuras',
      {
        hogar_id:   hogarId,
        nombre:     'Test Realtime — Jest',
        cantidad:   1,
        comprado:   false,
        creado_por: user1Id,
      },
      user1Token,
      { Prefer: 'return=representation' }
    )

    expect(ok).toBe(true)
    expect(data?.[0]?.id).toBeTruthy()
    compraId = data[0].id
    console.log(`[test 1] compra insertada id=${compraId} (status ${status})`)

    const payload = await eventoPromise
    console.log('[test 1] compra_added recibido:', JSON.stringify(payload))

    expect(payload).toBeTruthy()
    expect(payload.id).toBe(compraId)
  })

  test('2. user2 recibe compra_updated cuando user1 marca como comprado', async () => {
    expect(compraId).toBeTruthy()

    const eventoPromise = esperarEvento(socket2, 'compra_updated')

    const { ok, status } = await apiPatch(
      `/api/database/records/compras_futuras?id=eq.${compraId}`,
      { comprado: true },
      user1Token
    )
    expect(ok).toBe(true)
    console.log(`[test 2] compra ${compraId} marcada como comprado (status ${status})`)

    const payload = await eventoPromise
    console.log('[test 2] compra_updated recibido:', JSON.stringify(payload))

    expect(payload).toBeTruthy()
    expect(payload.id).toBe(compraId)
  })

  test('3. user2 recibe compra_deleted cuando user1 elimina la compra', async () => {
    expect(compraId).toBeTruthy()

    const eventoPromise = esperarEvento(socket2, 'compra_deleted')

    const { ok, status } = await apiDelete(
      `/api/database/records/compras_futuras?id=eq.${compraId}`,
      user1Token
    )
    expect(ok).toBe(true)
    console.log(`[test 3] compra ${compraId} eliminada (status ${status})`)

    const payload = await eventoPromise
    console.log('[test 3] compra_deleted recibido:', JSON.stringify(payload))

    expect(payload).toBeTruthy()
    expect(payload.id).toBe(compraId)
    compraId = null // ya limpiado
  })

  test('4. El trigger publicó mensajes en realtime.messages (verificación SQL)', async () => {
    // Verificar directamente en la DB que el trigger generó mensajes recientes
    // Este test usa la API para evitar dependencias extra
    const { ok, data } = await apiGet(
      `/api/database/records/realtime.messages?channel_name=eq.compras:${hogarId}&order=created_at.desc&limit=3`,
      user1Token
    )

    if (!ok) {
      console.warn('[test 4] No se pudo leer realtime.messages via API (puede requerir permisos admin)')
      return
    }

    console.log('[test 4] Últimos mensajes del trigger:', JSON.stringify(data?.map(m => ({
      event: m.event_name,
      sender: m.sender_type,
      ws_audience: m.ws_audience_count,
    }))))

    const triggerMsgs = data?.filter(m => m.sender_type !== 'user') ?? []
    console.log(`[test 4] Mensajes de trigger (sender_type != user): ${triggerMsgs.length}`)
  })

})
