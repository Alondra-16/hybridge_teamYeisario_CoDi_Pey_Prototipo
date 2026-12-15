import { User } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./BienvenidaPerfil.css";

// Heurística de nombres de pila; no determina el género de una persona.
const nombresFemeninos = new Set(`
  adriana alejandra alicia alondra amanda ana andrea angelica angela ariadna
  beatriz belen blanca camila carla carmen carolina catalina cecilia celia celi
  claudia cristina daniela diana dulce elena elisa elizabeth emilia erika esmeralda
  esperanza estefania eva evelyn fernanda gabriela guadalupe helena ines irene
  isabel isabella ivonne jacqueline janet jazmin jennifer jessica jimena jocelyn
  josefina julia juliana karen karla laura leticia liliana lorena lourdes lucia
  luisa luz marcela margarita maria mariana maribel marina marisol maritza marta
  martha melanie melissa michelle monica natalia nicole norma olivia paola patricia
  paulina priscila raquel rebeca regina renata rosa rosalia rosario ruth sabrina
  samantha sandra sara sarah silvia sofia susana tania teresa valentina valeria
  vanessa veronica victoria violeta ximena yolanda yaretzi zoe
`.trim().split(/\s+/));
const nombresMasculinos = new Set(`
  abraham adrian agustin alberto alejandro alfonso alfredo alonso andres angel
  antonio arturo benjamin brayan bruno carlos cesar cristian daniel david diego
  eduardo edgar edson elias emiliano emilio enrique erick ernesto esteban felipe
  fernando francisco gabriel gerardo gilberto gonzalo guillermo gustavo hector
  hugo ignacio isaac israel ivan jaime javier jesus joaquin jorge jose juan julian
  julio leonardo luis manuel marco marcos mario martin mateo matias mauricio miguel
  nicolas omar oscar pablo pedro rafael ramon raul ricardo roberto rodrigo ruben
  salvador samuel santiago sebastian sergio tomas ulises vicente victor
`.trim().split(/\s+/));
// Nombres de uso compartido: no elegir una forma sin una preferencia explícita.
const nombresAmbiguos = new Set(["alex", "andrea", "guadalupe", "rosario", "cruz", "trinidad", "reyes", "ariel", "rene"]);
function obtenerSaludo(nombre) {
  const partes = String(nombre || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().split(/[\s-]+/);
  const primero = partes[0];
  // Dos nombres compuestos frecuentes con una convención distinta a la primera palabra.
  if (primero === "jose" && partes[1] === "maria") return "¡Bienvenido!";
  if (primero === "maria" && partes[1] === "jose") return "¡Bienvenida!";
  if (nombresAmbiguos.has(primero)) return "¡Te damos la bienvenida!";
  if (nombresFemeninos.has(primero)) return "¡Bienvenida!";
  if (nombresMasculinos.has(primero)) return "¡Bienvenido!";
  return "¡Te damos la bienvenida!";
}

// Misma cuenta y misma clave de fotografía que Información personal.
function leerFoto(usuario) {
  const id = usuario?.id ?? usuario?.email;
  if (id == null || id === "") return "";
  try {
    return localStorage.getItem(`biteback-foto-perfil-${id}`) || "";
  } catch {
    return "";
  }
}

export default function BienvenidaPerfil({ rol, onOpen }) {
  const { sesionDe } = useAuth();
  const usuario = sesionDe(rol)?.usuario;
  const nombre = usuario?.nombre || usuario?.name || "";
  // Se vuelve a leer al abrir/cerrar el panel, incluyendo fotos recién guardadas.
  const foto = leerFoto(usuario);
  return (
    <button type="button" className="bb-welcome-profile" onClick={onOpen}
      aria-label="Abrir información personal" aria-haspopup="dialog">
      <span className="bb-welcome-avatar" aria-hidden="true">
        <User size={24} />
        {foto && <img key={foto} src={foto} alt="" onError={(e) => { e.currentTarget.hidden = true; }} />}
      </span>
      <span className="bb-welcome-copy">
        <span className="bb-welcome-greeting">{obtenerSaludo(nombre)}</span>
        <strong>{nombre || "Invitado"}</strong>
      </span>
    </button>
  );
}
