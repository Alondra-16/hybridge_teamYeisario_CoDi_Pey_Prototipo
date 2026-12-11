const API_URL = 'http://127.0.0.1:8001/api'

async function solicitudPago(ruta, token, opciones = {}) {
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
        : 'No se pudo procesar el pago'
    )
  }

  return datos
}

export function generarReferenciaPago(pedidoId, token) {
  return solicitudPago('/pagos/referencia', token, {
    method: 'POST',
    body: JSON.stringify({ pedido_id: pedidoId }),
  })
}

export function obtenerEstadoPago(pedidoId, token) {
  return solicitudPago(`/pagos/pedido/${pedidoId}`, token)
}