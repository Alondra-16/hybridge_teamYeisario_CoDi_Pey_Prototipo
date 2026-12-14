const API_BACKEND = 'https://biteback-api-buc5ezbnfrgjd8bk.brazilsouth-01.azurewebsites.net/api'
const API_PAGOS_CODI = 'https://biteback-codi-gze4e3frh8hvapen.brazilsouth-01.azurewebsites.net'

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