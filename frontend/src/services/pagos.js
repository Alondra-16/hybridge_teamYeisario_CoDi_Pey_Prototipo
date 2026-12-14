const API_BACKEND = 'http://127.0.0.1:8001/api'
const API_PAGOS_CODI = 'http://127.0.0.1:8000'

export async function generarCobroCodiQR({ pedidoId, monto, concepto }) {
  const respuesta = await fetch(`${API_PAGOS_CODI}/pagos/codi/qr`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pedido_id: pedidoId,
      monto: Number(monto),
      concepto: (concepto || `Pedido BiteBack #${pedidoId}`).slice(0, 40),
    }),
  })

  const datos = await respuesta.json()
  if (!respuesta.ok) {
    throw new Error(
      typeof datos.detail === 'string'
        ? datos.detail
        : 'No se pudo generar el código QR de CoDi'
    )
  }
  return datos
}

export async function consultarEstadoPedido(pedidoId, token) {
  const respuesta = await fetch(`${API_BACKEND}/pedidos/${pedidoId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  const datos = await respuesta.json()
  if (!respuesta.ok) {
    throw new Error(
      typeof datos.detail === 'string'
        ? datos.detail
        : 'No se pudo consultar el estado del pedido'
    )
  }
  return datos
}