// Test de upload a InsForge Storage — simula lo que hace la app en Android
// Ejecutar: node test-upload.mjs

const BASE_URL = 'https://6idnaikj.us-east.insforge.app'
const ANON_KEY = 'anon_3966338f4afebc4ed24cc6deccc355f4b044f697ed93e08ac211698bbceafc3b'
const BUCKET   = 'Documentos'

// ── 1. Login ─────────────────────────────────────────────────────────────────
async function login(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-anon-key': ANON_KEY },
    body: JSON.stringify({ email, password }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(`Login failed: ${JSON.stringify(data)}`)
  return data.access_token
}

// ── 2. Pedir estrategia de upload ─────────────────────────────────────────────
async function getUploadStrategy(token, path, contentType, size) {
  const res = await fetch(`${BASE_URL}/api/storage/buckets/${BUCKET}/upload-strategy`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-anon-key': ANON_KEY,
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({ filename: path, contentType, size }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(`Strategy failed: ${JSON.stringify(data)}`)
  return data
}

// ── 3. Upload con tipo correcto ────────────────────────────────────────────────
async function uploadBlob(token, path, blobBuffer, mimeType) {
  console.log(`\n--- Test: upload "${path}" como ${mimeType} (size: ${blobBuffer.byteLength}) ---`)

  const strategy = await getUploadStrategy(token, path, mimeType, blobBuffer.byteLength)
  console.log('Strategy method:', strategy.method)

  if (strategy.method === 'presigned') {
    const form = new FormData()
    if (strategy.fields) {
      for (const [k, v] of Object.entries(strategy.fields)) {
        form.append(k, v)
        if (k === 'Content-Type') console.log('S3 Content-Type field:', v)
      }
    }
    // Simular blob con tipo correcto (lo que queremos lograr en la app)
    const blob = new Blob([blobBuffer], { type: mimeType })
    console.log('Blob type:', blob.type, '| Blob size:', blob.size)
    form.append('file', blob, 'test.jpg')

    const uploadRes = await fetch(strategy.uploadUrl, { method: 'POST', body: form })
    console.log('Upload status:', uploadRes.status, uploadRes.statusText)
    if (!uploadRes.ok) {
      const txt = await uploadRes.text()
      console.error('Upload error body:', txt.slice(0, 300))
      return false
    }
    console.log('✅ Upload presignado OK')
    return true
  }

  if (strategy.method === 'direct') {
    console.log('Usando upload directo')
    const form = new FormData()
    form.append('file', new Blob([blobBuffer], { type: mimeType }), 'test.jpg')
    const uploadRes = await fetch(
      `${BASE_URL}/api/storage/buckets/${BUCKET}/objects/${encodeURIComponent(path)}`,
      { method: 'PUT', headers: { 'Authorization': `Bearer ${token}`, 'x-anon-key': ANON_KEY }, body: form }
    )
    console.log('Upload status:', uploadRes.status)
    return uploadRes.ok
  }
}

// ── 4. Upload con tipo vacío (simula fetch().blob() en Android) ───────────────
async function uploadBlobSinTipo(token, path, blobBuffer) {
  console.log(`\n--- Test: upload "${path}" SIN tipo (simula Android fetch blob) ---`)
  const strategy = await getUploadStrategy(token, path, 'application/octet-stream', blobBuffer.byteLength)
  console.log('Strategy method:', strategy.method)

  if (strategy.method === 'presigned') {
    const form = new FormData()
    if (strategy.fields) {
      for (const [k, v] of Object.entries(strategy.fields)) {
        form.append(k, v)
        if (k === 'Content-Type') console.log('S3 Content-Type field:', v)
      }
    }
    // Blob sin tipo — simula lo que devuelve fetch().blob() en RN
    const blob = new Blob([blobBuffer])
    console.log('Blob type:', JSON.stringify(blob.type), '| Blob size:', blob.size)
    form.append('file', blob, 'test.jpg')

    const uploadRes = await fetch(strategy.uploadUrl, { method: 'POST', body: form })
    console.log('Upload status:', uploadRes.status, uploadRes.statusText)
    if (!uploadRes.ok) {
      const txt = await uploadRes.text()
      console.error('Upload error body:', txt.slice(0, 300))
      return false
    }
    console.log('✅ Upload OK')
    return true
  }
}

// ── Imagen JPEG mínima válida (1x1 pixel) ─────────────────────────────────────
const JPEG_1PX = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8U' +
  'HRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgN' +
  'DRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIy' +
  'MjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAA' +
  'AAAAAAAAAAAAAAAAAP/EABQBAQAAAAAAAAAAAAAAAAAAAAD/xAAUEQEAAAAAAAAAAAAAAAAA' +
  'AAAA/9oADAMBAAIRAxEAPwCwABmX/9k=',
  'base64'
)

// ── Main ──────────────────────────────────────────────────────────────────────
;(async () => {
  try {
    console.log('Iniciando sesión como pipe...')
    const token = await login('pipe.castro.espinoza@gmail.com', 'Fortachones2024!')
    console.log('✅ Login OK')

    const ts = Date.now()
    await uploadBlob(token, `test/${ts}_con_tipo.jpg`, JPEG_1PX, 'image/jpeg')
    await uploadBlobSinTipo(token, `test/${ts}_sin_tipo.jpg`, JPEG_1PX)
  } catch (err) {
    console.error('ERROR:', err.message)
  }
})()
