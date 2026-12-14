const BASE = "https://biteback-api-buc5ezbnfrgjd8bk.brazilsouth-01.azurewebsites.net/api/productos";

async function request(token, path = "", method = "GET", body) {
  if (!token) throw new Error("Inicia sesión como vendedor.");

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
      typeof data?.detail === "string"
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail.map((x) => x.msg).join("; ")
          : `Error ${res.status}`,
    );
  }

  return data;
}

export const crearProducto = (token, body) => request(token, "", "POST", body);

export const inventario = (token, id) => request(token, `/inventario/${id}`);

export const actualizarProducto = (token, id, body) =>
  request(token, `/${id}`, "PUT", body);

export const eliminarProducto = (token, id) =>
  request(token, `/${id}`, "DELETE");

export const categoriasAPI = {
  Panadería: "panaderia",
  "Comida corrida": "comida",
  Cafetería: "bebidas",
  Postres: "postres",
  Frescos: "saludable",
};

export function fechaLocal(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(date.getDate()).padStart(2, "0")}`;
}

export function horario(fecha, from, until) {
  const inicio = new Date(`${fecha}T${from}:00`);
  const fin = new Date(`${fecha}T${until}:00`);

  if (
    !Number.isFinite(+inicio) ||
    !Number.isFinite(+fin) ||
    inicio >= fin ||
    fin <= new Date()
  ) {
    throw new Error(
      "Selecciona una fecha y horario de recogida válidos; el final debe ser futuro.",
    );
  }

  return {
    recogida_desde: inicio.toISOString(),
    caduca_en: fin.toISOString(),
  };
}

export function descuentoActual(fin) {
  const horas = (new Date(fin) - Date.now()) / 3600000;

  return horas <= 2 ? 70 : horas <= 5 ? 50 : 30;
}

export async function fotoComprimida(file) {
  const url = URL.createObjectURL(file);

  try {
    const img = new Image();
    img.src = url;

    await img.decode();

    const scale = Math.min(
      1,
      1000 / Math.max(img.naturalWidth, img.naturalHeight),
    );

    const canvas = document.createElement("canvas");

    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));

    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));

    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function normalizar(p) {
  const fin = new Date(p.caduca_en);

  const inicio = p.recogida_desde ? new Date(p.recogida_desde) : null;

  const hora = (d) => d.toTimeString().slice(0, 5);

  return {
    id: p.id,
    name: p.nombre,
    category:
      Object.keys(categoriasAPI).find(
        (k) => categoriasAPI[k] === p.categoria,
      ) || p.categoria,
    original: Number(p.precio_original),
    price: Number(p.precio_actual),
    discount: p.descuento_pct,
    units: p.stock,
    photos: p.fotos?.length ? p.fotos : p.imagen_url ? [p.imagen_url] : [],
    fecha: fechaLocal(fin),
    from: inicio ? hora(inicio) : "",
    until: hora(fin),
    status: p.activo ? "Disponible" : "Pausado",
    caduca_en: p.caduca_en,
  };
}
