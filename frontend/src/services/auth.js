const API_URL = 'http://127.0.0.1:8001/api'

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