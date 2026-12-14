const API_URL = 'https://biteback-api-buc5ezbnfrgjd8bk.brazilsouth-01.azurewebsites.net/api'

async function solicitudAuth(ruta, datos) {
  const respuesta = await fetch(`${API_URL}/auth/${ruta}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(datos)
  })

  const resultado = await respuesta.json()

  if (!respuesta.ok) {
    throw new Error(
      typeof resultado.detail === 'string'
        ? resultado.detail
        : 'Revisa los datos ingresados'
    )
  }

  return resultado
}

export function iniciarSesion(email, password) {
  return solicitudAuth('login', { email, password })
}

export function registrarUsuario(nombre, email, password, rol) {
  return solicitudAuth('registro', {
    nombre,
    email,
    password,
    rol
  })
}

export async function obtenerUsuario(token) {
  const respuesta = await fetch(`${API_URL}/auth/me`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  })

  if (!respuesta.ok) {
    throw new Error('Sesión inválida')
  }

  return respuesta.json()
}

// Operaciones privadas de la cuenta autenticada.
async function actualizarCuenta(token, ruta, datos) {
  if (!token) throw new Error('Inicia sesión para continuar.')
  let respuesta
  try {
    respuesta = await fetch(`${API_URL}/auth/${ruta}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor.')
  }
  const resultado = await respuesta.json().catch(() => null)
  if (!respuesta.ok) {
    throw new Error(typeof resultado?.detail === 'string' ? resultado.detail :
      respuesta.status === 422 ? 'Revisa el nombre, correo y longitud de la contraseña.' :
      `No se pudo guardar (${respuesta.status}).`)
  }
  return resultado
}

export function actualizarPerfil(token, datos) {
  return actualizarCuenta(token, 'me', datos)
}

export function cambiarPassword(token, password_actual, password_nueva) {
  return actualizarCuenta(token, 'password', { password_actual, password_nueva })
}
