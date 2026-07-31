/**
 * Test de integración: subida de foto (test.jpeg) y creación de compra futura en InsForge.
 *
 * Ejecutar: npm test
 *
 * Qué verifica:
 *  1. test.jpeg existe en el proyecto y tiene contenido.
 *  2. La foto se sube correctamente al bucket Documentos con tipo MIME image/jpeg.
 *  3. La URL firmada de la foto es accesible via HTTP.
 *  4. Se inserta un registro en compras_futuras con la foto_url.
 *  5. El registro aparece al consultar la DB por el hogar.
 *
 * Limpieza: afterAll elimina el registro y el archivo de Storage creados durante el test.
 *
 * NOTA: El error de foto en Expo GO ocurre porque fetch().blob() en React Native
 * devuelve un Blob con blob.type vacío. El SDK usa blob.type para solicitar la
 * estrategia de upload y puede solicitar el Content-Type incorrecto.
 * Este test verifica que el upload con tipo MIME correcto funciona en Node.
 */

const fs   = require('fs')
const path = require('path')

require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

const BASE_URL = process.env.EXPO_PUBLIC_INSFORGE_URL
const ANON_KEY = process.env.EXPO_PUBLIC_INSFORGE_ANON_KEY
const BUCKET   = 'Documentos'
const FOTO_PATH = path.join(__dirname, '..', 'test.jpeg')

const TEST_EMAIL    = process.env.TEST_EMAIL
const TEST_PASSWORD = process.env.TEST_PASSWORD

// Estado compartido entre tests (inicializado en beforeAll)
let accessToken        = null
let userId             = null
let hogarId            = null
let uploadedStoragePath = null
let compraId           = null

// ─── Helpers HTTP ─────────────────────────────────────────────────────────────

function jsonHeaders(token) {
  return {
    'Content-Type': 'application/json',
    'x-anon-key':   ANON_KEY,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

async function apiGet(path, token) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: jsonHeaders(token),
  })
  const data = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, data }
}

async function apiPost(path, body, token, extraHeaders = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method:  'POST',
    headers: { ...jsonHeaders(token), ...extraHeaders },
    body:    JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, data }
}

async function apiDelete(path, token) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method:  'DELETE',
    headers: jsonHeaders(token),
  })
  return { ok: res.ok, status: res.status }
}

// Crea una URL firmada para un objeto en Storage (GET download-strategy)
async function crearUrlFirmada(token, storagePath, expiresIn = 3600) {
  const encoded = encodeURIComponent(storagePath)
  const url = `${BASE_URL}/api/storage/buckets/${BUCKET}/download-strategy/objects/${encoded}?expiresIn=${expiresIn}`
  const res = await fetch(url, { headers: jsonHeaders(token) })
  const data = await res.json().catch(() => null)
  console.log(`[crearUrlFirmada] ${res.status} → ${JSON.stringify(data)}`)
  return { ok: res.ok, status: res.status, url: data?.url ?? null }
}

// Sube un Blob a InsForge Storage usando la estrategia que devuelve el servidor
// Sube un Blob a InsForge Storage y devuelve { key } — el path real del objeto en el bucket.
// Maneja presigned (S3) con paso de confirmación opcional, y direct (PUT al endpoint de InsForge).
async function subirBlob(token, storagePath, blob, mimeType) {
  const { ok, data: strategy } = await apiPost(
    `/api/storage/buckets/${BUCKET}/upload-strategy`,
    { filename: storagePath, contentType: mimeType, size: blob.size },
    token
  )

  if (!ok) throw new Error(`upload-strategy falló: ${JSON.stringify(strategy)}`)
  console.log(`[subirBlob] estrategia: method=${strategy.method}, key=${strategy.key}, confirmRequired=${strategy.confirmRequired}`)

  const form = new FormData()

  if (strategy.method === 'presigned') {
    if (strategy.fields) {
      for (const [k, v] of Object.entries(strategy.fields)) {
        form.append(k, v)
      }
    }
    form.append('file', blob, path.basename(storagePath))

    const uploadRes = await fetch(strategy.uploadUrl, { method: 'POST', body: form })
    if (!uploadRes.ok) {
      const txt = await uploadRes.text()
      throw new Error(`Upload presignado falló (${uploadRes.status}): ${txt.slice(0, 300)}`)
    }

    // Paso de confirmación: informar a InsForge que el archivo llegó a S3
    if (strategy.confirmRequired && strategy.confirmUrl) {
      const confirmRes = await fetch(`${BASE_URL}${strategy.confirmUrl}`, {
        method:  'POST',
        headers: jsonHeaders(token),
        body:    JSON.stringify({ size: blob.size, contentType: mimeType }),
      })
      const confirmData = await confirmRes.json().catch(() => null)
      console.log(`[subirBlob] confirm → ${confirmRes.status}`, JSON.stringify(confirmData))
      if (!confirmRes.ok) {
        throw new Error(`Confirm falló (${confirmRes.status}): ${JSON.stringify(confirmData)}`)
      }
    }

    return { key: strategy.key ?? storagePath }
  }

  if (strategy.method === 'direct') {
    form.append('file', blob, path.basename(storagePath))
    const uploadRes = await fetch(
      `${BASE_URL}/api/storage/buckets/${BUCKET}/objects/${encodeURIComponent(storagePath)}`,
      {
        method:  'PUT',
        headers: { Authorization: `Bearer ${token}`, 'x-anon-key': ANON_KEY },
        body:    form,
      }
    )
    if (!uploadRes.ok) {
      const txt = await uploadRes.text()
      throw new Error(`Upload directo falló (${uploadRes.status}): ${txt.slice(0, 300)}`)
    }
    return { key: strategy.key ?? storagePath }
  }

  throw new Error(`Estrategia de upload desconocida: ${strategy.method}`)
}

// ─── Setup / Teardown ────────────────────────────────────────────────────────

beforeAll(async () => {
  if (!BASE_URL || !ANON_KEY) {
    throw new Error(
      'Faltan variables de entorno. Crea un .env con ' +
      'EXPO_PUBLIC_INSFORGE_URL y EXPO_PUBLIC_INSFORGE_ANON_KEY'
    )
  }

  // Login
  const { ok, data: auth } = await apiPost('/api/auth/sessions', {
    email:    TEST_EMAIL,
    password: TEST_PASSWORD,
  })
  if (!ok) throw new Error(`Login fallido: ${JSON.stringify(auth)}`)

  // InsForge devuelve camelCase: { accessToken, user: { id } }
  accessToken = auth.accessToken
  userId      = auth.user?.id ?? auth.id
  console.log(`[setup] userId=${userId}, token=${accessToken ? 'OK' : 'FALTANTE'}`)

  // Obtener hogar_id del perfil
  const perfilUrl = `/api/database/records/perfiles?select=hogar_id&id=eq.${userId}`
  const { ok: perfilOk, status: perfilStatus, data: perfiles } = await apiGet(perfilUrl, accessToken)
  console.log(`[setup] GET ${perfilUrl} → ${perfilStatus}`, JSON.stringify(perfiles))

  if (!perfilOk || !perfiles?.length) {
    throw new Error(`No se pudo obtener el perfil (${perfilStatus}): ${JSON.stringify(perfiles)}`)
  }
  hogarId = perfiles[0].hogar_id
  if (!hogarId) throw new Error('El usuario de prueba no tiene hogar asignado')
})

afterAll(async () => {
  // Eliminar la compra futura creada
  if (compraId) {
    const { ok } = await apiDelete(
      `/api/database/records/compras_futuras?id=eq.${compraId}`,
      accessToken
    )
    console.log(`[afterAll] Eliminación de compra ${compraId}: ${ok ? 'OK' : 'FALLIDA'}`)
  }

  // Eliminar el archivo subido al storage
  if (uploadedStoragePath) {
    const encoded = encodeURIComponent(uploadedStoragePath)
    const res = await fetch(
      `${BASE_URL}/api/storage/buckets/${BUCKET}/objects/${encoded}`,
      { method: 'DELETE', headers: jsonHeaders(accessToken) }
    )
    console.log(`[afterAll] Eliminación de storage ${uploadedStoragePath}: ${res.ok ? 'OK' : 'FALLIDA (status ' + res.status + ')'}`)
  }
})

// ─── Tests: Foto ──────────────────────────────────────────────────────────────

describe('Subida de foto a InsForge Storage', () => {

  test('test.jpeg existe en el proyecto y tiene contenido', () => {
    expect(fs.existsSync(FOTO_PATH)).toBe(true)
    const { size } = fs.statSync(FOTO_PATH)
    expect(size).toBeGreaterThan(100)
    console.log(`[test] test.jpeg tamaño: ${size} bytes`)
  })

  test('sube test.jpeg al bucket Documentos con tipo MIME image/jpeg', async () => {
    const buffer  = fs.readFileSync(FOTO_PATH)

    // Crear Blob con tipo MIME explícito.
    // En React Native, fetch().blob() devuelve un Blob con type="" (vacío),
    // lo que puede provocar un Content-Type incorrecto en el presigned upload.
    const blob    = new Blob([buffer], { type: 'image/jpeg' })
    expect(blob.type).toBe('image/jpeg')

    const storagePath = `compras/${hogarId}/${Date.now()}-jest-test.jpg`

    const { key } = await subirBlob(accessToken, storagePath, blob, 'image/jpeg')
    expect(key).toBeTruthy()

    uploadedStoragePath = key
    console.log(`[test] Foto subida — key real: ${key}`)
  })

  test('genera URL firmada accesible de la foto subida (1h TTL)', async () => {
    expect(uploadedStoragePath).toBeTruthy()

    const { ok, url: signedUrl } = await crearUrlFirmada(accessToken, uploadedStoragePath)

    expect(ok).toBe(true)
    expect(signedUrl).toMatch(/^https?:\/\//)

    // La URL debe devolver la imagen (status 200)
    const imgRes = await fetch(signedUrl)
    expect(imgRes.ok).toBe(true)
    expect(imgRes.headers.get('content-type')).toMatch(/image/)

    console.log(`[test] Signed URL verificada: ${signedUrl.substring(0, 80)}...`)
  })

})

// ─── Tests: Base de datos ─────────────────────────────────────────────────────

describe('Creación de compra futura con foto en InsForge DB', () => {

  test('inserta una compra futura con foto_url válida', async () => {
    expect(uploadedStoragePath).toBeTruthy()

    // Obtener URL firmada para guardar en la DB
    const { ok: signOk, url: fotoUrl } = await crearUrlFirmada(accessToken, uploadedStoragePath)
    expect(signOk).toBe(true)

    // Insertar compra futura
    const { ok, data } = await apiPost(
      '/api/database/records/compras_futuras',
      {
        hogar_id:    hogarId,
        nombre:      'Test Jest — Compra con test.jpeg',
        descripcion: 'Insertado por test automatizado. Borrar si ves esto.',
        cantidad:    1,
        foto_url:    fotoUrl,
        creado_por:  userId,
      },
      accessToken,
      { Prefer: 'return=representation' }
    )

    expect(ok).toBe(true)
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(1)

    const compra = data[0]
    expect(compra.id).toBeTruthy()
    expect(compra.nombre).toBe('Test Jest — Compra con test.jpeg')
    expect(compra.foto_url).toMatch(/^https?:\/\//)
    expect(compra.hogar_id).toBe(hogarId)

    compraId = compra.id
    console.log(`[test] Compra creada id=${compraId}`)
    console.log(`[test] foto_url=${compra.foto_url.substring(0, 80)}...`)
  })

  test('la compra aparece en la consulta del hogar', async () => {
    expect(compraId).toBeTruthy()

    const { ok, data } = await apiGet(
      `/api/database/records/compras_futuras?id=eq.${compraId}&hogar_id=eq.${hogarId}&select=id,nombre,foto_url,cantidad`,
      accessToken
    )

    expect(ok).toBe(true)
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(1)

    const compra = data[0]
    expect(compra.id).toBe(compraId)
    expect(compra.nombre).toBe('Test Jest — Compra con test.jpeg')
    expect(compra.foto_url).toBeTruthy()
    expect(compra.cantidad).toBe(1)
  })

})
