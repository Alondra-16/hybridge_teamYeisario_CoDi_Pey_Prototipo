// VITE_API_URL es la URL base publica del backend, no una clave privada.
// Ejemplo local: http://127.0.0.1:8001/api
// Para Azure, configurar la URL del backend en el entorno de Vite.
const configured = import.meta.env.VITE_API_URL?.trim();
export const API_URL = (configured || "http://127.0.0.1:8001/api").replace(/\/+$/, "");
