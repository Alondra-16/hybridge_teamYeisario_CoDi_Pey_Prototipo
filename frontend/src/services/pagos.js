import { API_URL } from "./apiConfig";
const API_BACKEND = API_URL;

// Los cobros quedan deshabilitados hasta integrar la validacion del pedido
// en el servidor y verificar los eventos autenticos del proveedor.
export async function generarCobroCodiQR() {
  throw new Error('Los pagos CoDi no estan habilitados durante la integracion.');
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