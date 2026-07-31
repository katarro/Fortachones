import { insforge } from '../../lib/insforge'
import type { RespuestaApi, UsuarioAuth, Perfil } from '../../types'

// ─── Registro ─────────────────────────────────────────────────────────────────

export async function registrarUsuario(params: {
  email: string
  password: string
  nombreCompleto: string
}): Promise<RespuestaApi<UsuarioAuth>> {
  const { email, password, nombreCompleto } = params

  const { data: authData, error: authError } = await insforge.auth.signUp({
    email,
    password,
    name: nombreCompleto,
  })

  if (authError || !authData?.user) {
    return { datos: null, error: authError?.message ?? 'Error al registrar' }
  }

  return {
    datos: {
      id: authData.user.id,
      email: authData.user.email ?? '',
      perfil: {
        id: authData.user.id,
        nombre_completo: nombreCompleto,
        hogar_id: null,
        creado_en: new Date().toISOString(),
      },
    },
    error: null,
  }
}

// ─── Login ────────────────────────────────────────────────────────────────────

export async function iniciarSesion(params: {
  email: string
  password: string
}): Promise<RespuestaApi<UsuarioAuth>> {
  const { email, password } = params

  const { data, error } = await insforge.auth.signInWithPassword({
    email,
    password,
  })

  if (error || !data?.user) {
    return { datos: null, error: error?.message ?? 'Credenciales incorrectas' }
  }

  const { data: perfil } = await insforge.database
    .from('perfiles')
    .select('*')
    .eq('id', data.user.id)
    .single<Perfil>()

  return {
    datos: {
      id: data.user.id,
      email: data.user.email ?? '',
      perfil: perfil ?? null,
    },
    error: null,
  }
}

// ─── Logout ───────────────────────────────────────────────────────────────────

export async function cerrarSesion(): Promise<void> {
  await insforge.auth.signOut()
}

// ─── Sesión activa ────────────────────────────────────────────────────────────

export async function obtenerUsuarioActual(): Promise<UsuarioAuth | null> {
  const { data } = await insforge.auth.getCurrentUser()

  if (!data?.user) return null

  const { data: perfil, error: errorPerfil } = await insforge.database
    .from('perfiles')
    .select('*')
    .eq('id', data.user.id)
    .single<Perfil>()

  if (errorPerfil) console.warn('[auth] error al leer perfiles:', errorPerfil)

  return {
    id: data.user.id,
    email: data.user.email ?? '',
    perfil: perfil ?? null,
  }
}

// ─── Observar cambios de sesión ───────────────────────────────────────────────

export function escucharCambiosAuth(
  callback: (usuario: UsuarioAuth | null) => void
): () => void {
  return insforge.auth.onAuthStateChange(async (user: any) => {
    if (!user) {
      callback(null)
      return
    }

    const userId = user.id ?? user.user?.id
    if (!userId) return

    const { data: perfil, error: errorPerfil } = await insforge.database
      .from('perfiles')
      .select('*')
      .eq('id', userId)
      .single<Perfil>()

    if (errorPerfil) console.warn('[auth] error en escucharCambiosAuth → perfiles:', errorPerfil)

    callback({
      id: userId,
      email: user.email ?? user.user?.email ?? '',
      perfil: perfil ?? null,
    })
  })
}
