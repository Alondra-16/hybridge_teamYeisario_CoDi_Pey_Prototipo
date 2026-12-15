import { API_URL as API_BASE } from "./apiConfig";
const API_URL = API_BASE + "/establecimientos";

async function solicitud(token, ruta = "", method = "GET", body) {
  if (!token) throw new Error("Inicia sesión como vendedor.");

  let response;

  try {
    response = await fetch(`${API_URL}${ruta}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error(
      "No se pudo conectar con el servidor. Comprueba que FastAPI esté iniciado.",
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : `No se pudo completar la solicitud (${response.status}).`,
    );
  }

  return data;
}

export const listarEstablecimientos = (token) => solicitud(token, "/mios");

export function crearEstablecimiento(a, b) {
  const [token, datos] = typeof a === 'string' ? [a, b] : [b, a];
  return solicitud(token, '', 'POST', datos);
}

export const actualizarEstablecimiento = (token, id, datos) =>
  solicitud(token, `/${encodeURIComponent(id)}`, "PUT", datos);

export const obtenerMisEstablecimientos = listarEstablecimientos;
export const obtenerEstablecimiento = (id, token) => solicitud(token, `/${encodeURIComponent(id)}`);
export const obtenerEstadisticasEstablecimiento = (id, token) => solicitud(token, `/${encodeURIComponent(id)}/estadisticas`);
