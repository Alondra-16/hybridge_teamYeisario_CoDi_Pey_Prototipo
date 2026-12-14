const BASE = "https://biteback-api-buc5ezbnfrgjd8bk.brazilsouth-01.azurewebsites.net/api/pedidos";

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

export const crearPedido = (token, items) =>
  request(token, "", "POST", { items });

export const misPedidos = (token) => request(token, "/mios");

export const cancelarPedido = (token, id) =>
  request(token, `/${id}/cancelar`, "POST");

export const pedidosRecibidos = (token, id) =>
  request(token, `/establecimiento/${id}`);

export const validarCodigo = (token, id, codigo) =>
  request(token, "/validar-codigo", "POST", {
    establecimiento_id: id,
    codigo,
  });
