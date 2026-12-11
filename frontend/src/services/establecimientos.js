const API_URL = 'http://127.0.0.1:8001/api'

async function solicitudEstablecimiento(ruta, token, opciones = {}) {
  const respuesta = await fetch(`${API_URL}${ruta}`, {
    ...opciones,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...opciones.headers,
    },
  })

  const datos = await respuesta.json()

  if (!respuesta.ok) {
    throw new Error(
      typeof datos.detail === 'string'
        ? datos.detail
        : 'No se pudo procesar el establecimiento'
    )
  }

  return datos
}

export function crearEstablecimiento(datosEstablecimiento, token) {
  return solicitudEstablecimiento('/establecimientos', token, {
    method: 'POST',
    body: JSON.stringify(datosEstablecimiento),
  })
}

export function obtenerMisEstablecimientos(token) {
  return solicitudEstablecimiento('/establecimientos/mios', token)
}

export function obtenerEstablecimiento(establecimientoId, token) {
  return solicitudEstablecimiento(`/establecimientos/${establecimientoId}`, token)
}

export function obtenerEstadisticasEstablecimiento(establecimientoId, token) {
  return solicitudEstablecimiento(`/establecimientos/${establecimientoId}/estadisticas`, token)
}