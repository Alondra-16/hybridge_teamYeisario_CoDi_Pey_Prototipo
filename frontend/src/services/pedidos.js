const API_URL = 'http://127.0.0.1:8001/api'

async function solicitud(ruta, token, opciones = {}) {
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
        : 'No se pudo procesar el pedido'
    )
  }

  return datos
}

export function crearPedido(carrito, token) {
  return solicitud('/pedidos', token, {
    method: 'POST',
    body: JSON.stringify({
      items: carrito.map(item => ({
        producto_id: item.id,
        cantidad: item.cantidad,
      })),
    }),
  })
}

export function obtenerPedido(id, token) {
  return solicitud(`/pedidos/${id}`, token)
}

export function obtenerMisPedidos(token) {
  return solicitud('/pedidos/mios', token)
}

export function cancelarPedido(id, token) {
  return solicitud(`/pedidos/${id}/cancelar`, token, {
    method: 'POST',
  })
}

export function obtenerPedidosEstablecimiento(establecimientoId, token) {
  return solicitud(`/pedidos/establecimiento/${establecimientoId}`, token)
}

export function validarCodigoRecoleccion(establecimientoId, codigo, token) {
  return solicitud('/pedidos/validar-codigo', token, {
    method: 'POST',
    body: JSON.stringify({
      establecimiento_id: establecimientoId,
      codigo,
    }),
  })
}