const API_URL = 'https://biteback-api-buc5ezbnfrgjd8bk.brazilsouth-01.azurewebsites.net/api'

async function solicitudProducto(ruta, token = null, opciones = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...opciones.headers,
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const respuesta = await fetch(`${API_URL}${ruta}`, {
    ...opciones,
    headers,
  })

  if (respuesta.status === 204) {
    return null
  }

  const datos = await respuesta.json()

  if (!respuesta.ok) {
    throw new Error(
      typeof datos.detail === 'string'
        ? datos.detail
        : 'No se pudo procesar la operación de productos'
    )
  }

  return datos
}

export async function obtenerProductos() {
  const datos = await solicitudProducto('/productos')
  return datos.productos ?? datos
}

export function obtenerProductoPorId(productoId) {
  return solicitudProducto(`/productos/${productoId}`)
}

export async function obtenerInventarioEstablecimiento(establecimientoId, token) {
  const datos = await solicitudProducto(`/productos/inventario/${establecimientoId}`, token)
  return datos.productos ?? datos
}

export function crearProducto(producto, token) {
  return solicitudProducto('/productos', token, {
    method: 'POST',
    body: JSON.stringify(producto),
  })
}

export function actualizarProducto(productoId, datosActualizados, token) {
  return solicitudProducto(`/productos/${productoId}`, token, {
    method: 'PUT',
    body: JSON.stringify(datosActualizados),
  })
}

export function eliminarProducto(productoId, token) {
  return solicitudProducto(`/productos/${productoId}`, token, {
    method: 'DELETE',
  })
}