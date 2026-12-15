import { API_URL } from "./apiConfig";
const BASE = API_URL + "/pedidos";

async function request(token, path = "", method = "GET", body) {
  if (!token) {
    throw new Error("Inicia sesión para continuar.");
  }

  const res = await fetch(BASE + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(
      typeof data?.detail === "string" ? data.detail : `Error ${res.status}`,
    );
  }

  return data;
}

export function crearPedido(a, b) {
  const [token, items] = typeof a === "string" ? [a, b] : [b, a];
  return request(token, "", "POST", {
    items: items.map((item) => ({
      producto_id: item.producto_id ?? item.id,
      cantidad: item.cantidad,
    })),
  });
}

export const misPedidos = (token) => request(token, "/mios");

export function cancelarPedido(a, b) {
  const [token, id] =
    typeof a === "string" && typeof b !== "string"
      ? [a, b]
      : typeof a !== "string"
        ? [b, a]
        : /^\d+$/.test(a)
          ? [b, a]
          : [a, b];
  return request(token, `/${encodeURIComponent(id)}/cancelar`, "POST");
}

export const pedidosRecibidos = (token, id) =>
  request(token, `/establecimiento/${id}`);

export const validarCodigo = (token, id, codigo) =>
  request(token, "/validar-codigo", "POST", {
    establecimiento_id: id,
    codigo,
  });

export const obtenerMisPedidos = misPedidos;
export const obtenerPedido = (id, token) =>
  request(token, `/${encodeURIComponent(id)}`);
export const obtenerPedidosEstablecimiento = (id, token) =>
  pedidosRecibidos(token, id);
export const validarCodigoRecoleccion = (id, codigo, token) =>
  validarCodigo(token, id, codigo);
