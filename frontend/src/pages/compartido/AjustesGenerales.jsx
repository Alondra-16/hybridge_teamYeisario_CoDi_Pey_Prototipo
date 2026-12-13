import { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  User,
  Lock,
  Bell,
  Globe,
  HelpCircle,
  ShieldCheck,
  Info,
  LogOut,
  ChevronRight,
  CheckCircle,
  Camera,
  Trash2,
  Save,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./AjustesGenerales.css";

const groups = [
  [
    "Cuenta",
    [
      ["perfil", "Información personal", User],
      ["clave", "Cambiar contraseña", Lock],
    ],
  ],
  [
    "Preferencias",
    [
      ["avisos", "Notificaciones", Bell],
      ["idioma", "Idioma", Globe],
    ],
  ],
  [
    "Información y soporte",
    [
      ["ayuda", "Ayuda y soporte", HelpCircle],
      ["privacidad", "Privacidad y seguridad", ShieldCheck],
      ["acerca", "Acerca de Bite Back", Info],
    ],
  ],
];
const defaults = { pedidos: true, ofertas: true, recogida: true };

// La fotografía es local y se separa por cuenta; no modifica la sesión.
function leerFoto(key) {
  if (!key) return "";
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function AvatarPerfil({ foto }) {
  return (
    <span className="bb-general-avatar bb-perfil-avatar">
      {foto ? (
        <img src={foto} alt="Fotografía de perfil" />
      ) : (
        <User size={32} />
      )}
    </span>
  );
}

function PerfilPersonal({ usuario, photoKey, onSaved }) {
  const [saved, setSaved] = useState(() => leerFoto(photoKey));
  const [foto, setFoto] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const input = useRef(null);
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  async function seleccionar(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) {
      setMessage("Selecciona una imagen de hasta 15 MB.");
      return;
    }
    const current = ++request.current;
    setBusy(true);
    setMessage("");
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = url;
      });
      if (current !== request.current) return;
      const scale = Math.min(1, 512 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas no disponible");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      setFoto(canvas.toDataURL("image/jpeg", 0.82));
    } catch {
      if (current === request.current)
        setMessage("No se pudo abrir la imagen. Prueba con otra fotografía.");
    } finally {
      URL.revokeObjectURL(url);
      if (current === request.current) setBusy(false);
    }
  }

  function guardar() {
    if (!photoKey || busy) return;
    try {
      if (foto) localStorage.setItem(photoKey, foto);
      else localStorage.removeItem(photoKey);
      setSaved(foto);
      setMessage("Fotografía guardada en este dispositivo.");
      onSaved();
    } catch {
      setMessage(
        "No se pudo guardar la fotografía. Revisa el espacio disponible.",
      );
    }
  }

  return (
    <>
      <div className="bb-perfil-photo">
        <AvatarPerfil foto={foto} />
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={seleccionar}
        />
        <button
          type="button"
          className="bb-general-secondary"
          disabled={busy || !photoKey}
          onClick={() => input.current?.click()}
        >
          <Camera size={18} />{" "}
          {busy ? "Procesando imagen…" : "Cambiar fotografía"}
        </button>
        {foto && (
          <button
            type="button"
            className="bb-general-danger"
            disabled={busy}
            onClick={() => {
              setFoto("");
              setMessage("");
            }}
          >
            <Trash2 size={17} /> Eliminar fotografía
          </button>
        )}
      </div>
      <label>
        Nombre completo
        <input readOnly value={usuario?.nombre || usuario?.name || ""} />
      </label>
      <label>
        Correo electrónico
        <input readOnly value={usuario?.email || ""} />
      </label>
      <p>
        El nombre y el correo provienen de tu sesión. Su edición requiere un
        servicio de actualización de usuarios.
      </p>
      <p>
        La fotografía se conserva únicamente en este navegador y no se envía al
        servidor.
      </p>
      {!photoKey && (
        <p>No se pudo identificar la cuenta para guardar una fotografía.</p>
      )}
      <button
        type="button"
        className="bb-general-primary"
        disabled={busy || !photoKey || foto === saved}
        onClick={guardar}
      >
        <Save size={18} /> Guardar cambios
      </button>
      <button
        type="button"
        className="bb-general-secondary"
        disabled={busy || foto === saved}
        onClick={() => {
          setFoto(saved);
          setMessage("");
        }}
      >
        Descartar cambios
      </button>
      {message && (
        <p role="status" className="bb-perfil-message">
          {message}
        </p>
      )}
    </>
  );
}

export default function AjustesGenerales() {
  const navigate = useNavigate();
  const location = useLocation();
  const { usuario, autenticado, cerrarSesion } = useAuth();
  const accountId = usuario?.id ?? usuario?.email;
  const photoKey =
    autenticado && accountId != null && accountId !== ""
      ? `biteback-foto-perfil-${accountId}`
      : null;
  const [, refreshPhoto] = useState(0);
  const [page, setPage] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const key = `biteback-preferencias-${usuario?.id ?? usuario?.email ?? "invitado"}`;
  const [prefs, setPrefs] = useState(() => {
    try {
      return { ...defaults, ...JSON.parse(localStorage.getItem(key) || "{}") };
    } catch {
      return { ...defaults };
    }
  });
  const title = groups
    .flatMap(([, items]) => items)
    .find(([id]) => id === page)?.[1];
  const back = () => {
    if (page) {
      setPage("");
      setNotice("");
    } else navigate(location.state?.from || "/", { replace: true });
  };
  const login = () => navigate("/login");
  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
      setNotice("Preferencias guardadas en este dispositivo.");
    } catch {
      setNotice("No se pudieron guardar las preferencias.");
    }
  };
  return (
    <section className="bb-general">
      <header className="bb-general-header">
        <button type="button" onClick={back} aria-label="Volver">
          <ArrowLeft size={21} />
        </button>
        <h2>{title || "Ajustes generales"}</h2>
      </header>
      <div className="bb-general-content">
        {!page ? (
          <>
            <div className="bb-general-card bb-general-profile">
              <AvatarPerfil foto={leerFoto(photoKey)} />
              <h3>{usuario?.nombre || usuario?.name || "Mi perfil"}</h3>
              <p>
                {autenticado
                  ? usuario?.email || "Administra tu cuenta"
                  : "Administra tu cuenta de Bite Back"}
              </p>
              {!autenticado && (
                <button className="bb-general-primary" onClick={login}>
                  Iniciar sesión
                </button>
              )}
            </div>
            {groups.map(([group, items]) => (
              <section key={group}>
                <h3 className="bb-general-label">{group}</h3>
                <div className="bb-general-card bb-general-list">
                  {items.map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setPage(id);
                        setNotice("");
                      }}
                    >
                      <Icon size={20} />
                      <span>{label}</span>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                </div>
              </section>
            ))}
            {autenticado && (
              <button
                type="button"
                className="bb-general-danger"
                onClick={() => setConfirm(true)}
              >
                <LogOut size={19} /> Cerrar sesión
              </button>
            )}
            <p className="bb-general-footer">
              Bite·Back · Buena comida. Nuevas oportunidades.
            </p>
          </>
        ) : (
          <div className="bb-general-card bb-general-detail">
            {page === "perfil" &&
              (autenticado ? (
                <PerfilPersonal
                  key={photoKey || "sin-cuenta"}
                  usuario={usuario}
                  photoKey={photoKey}
                  onSaved={() => refreshPhoto((n) => n + 1)}
                />
              ) : (
                <>
                  <p>Inicia sesión para consultar tu información personal.</p>
                  <button className="bb-general-primary" onClick={login}>
                    Iniciar sesión
                  </button>
                </>
              ))}
            {page === "clave" && (
              <>
                <p>
                  {autenticado
                    ? "El cambio de contraseña todavía no está conectado al servidor."
                    : "Inicia sesión para administrar tu cuenta."}
                </p>
                {!autenticado && (
                  <button className="bb-general-primary" onClick={login}>
                    Iniciar sesión
                  </button>
                )}
              </>
            )}
            {page === "avisos" && (
              <>
                {[
                  ["pedidos", "Nuevos pedidos"],
                  ["ofertas", "Ofertas y promociones"],
                  ["recogida", "Recordatorios de recogida"],
                ].map(([id, label]) => (
                  <label className="bb-general-toggle" key={id}>
                    {label}
                    <input
                      type="checkbox"
                      checked={prefs[id]}
                      onChange={(e) =>
                        setPrefs((old) => ({ ...old, [id]: e.target.checked }))
                      }
                    />
                  </label>
                ))}
                <p>
                  Estas preferencias se guardan localmente. El envío de
                  notificaciones todavía no está conectado.
                </p>
                <button className="bb-general-primary" onClick={save}>
                  Guardar preferencias
                </button>
              </>
            )}
            {page === "idioma" && (
              <>
                <p>Idioma actual: Español.</p>
                <p>
                  Otros idiomas estarán disponibles cuando se traduzca la
                  aplicación.
                </p>
              </>
            )}
            {page === "ayuda" && (
              <>
                <h3>Preguntas frecuentes</h3>
                <details>
                  <summary>¿Cómo publico una oferta?</summary>
                  <p>
                    En modo vendedor, selecciona Agregar productos y completa la
                    información del paquete.
                  </p>
                </details>
                <details>
                  <summary>¿Cómo encuentro alimentos?</summary>
                  <p>En modo comprador, selecciona Explorar productos.</p>
                </details>
                <details>
                  <summary>¿Cómo cambio la ubicación de mi negocio?</summary>
                  <p>En el menú Tu negocio, entra a Ajustes.</p>
                </details>
                <p>
                  El canal de contacto con soporte está pendiente de
                  configuración.
                </p>
              </>
            )}
            {page === "privacidad" && (
              <>
                <h3>Información y seguridad</h3>
                <p>
                  No compartas tu contraseña ni tus códigos de recogida. Cierra
                  sesión al usar un dispositivo compartido.
                </p>
                <p>
                  Algunas preferencias y datos del negocio se guardan en este
                  navegador. El aviso de privacidad oficial está pendiente de
                  publicación.
                </p>
              </>
            )}
            {page === "acerca" && (
              <>
                <h3>Bite·Back</h3>
                <p>Buena comida. Nuevas oportunidades.</p>
                <p>
                  Buscamos reducir el desperdicio de alimentos conectando
                  establecimientos y compradores.
                </p>
              </>
            )}
            {notice && (
              <p role="status" className="bb-general-notice">
                {notice}
              </p>
            )}
          </div>
        )}
      </div>
      {confirm && (
        <div className="bb-general-overlay">
          <div
            className="bb-general-card bb-general-detail"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="bb-general-logout"
          >
            <h3 id="bb-general-logout">¿Cerrar sesión?</h3>
            <p>Podrás iniciar sesión nuevamente cuando quieras.</p>
            <button
              className="bb-general-danger"
              onClick={() => {
                cerrarSesion();
                navigate("/login", { replace: true });
              }}
            >
              Cerrar sesión
            </button>
            <button
              autoFocus
              className="bb-general-secondary"
              onClick={() => setConfirm(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
