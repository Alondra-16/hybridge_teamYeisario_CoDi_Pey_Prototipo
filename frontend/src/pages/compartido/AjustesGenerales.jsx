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
  Eye,
  EyeOff,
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

function CampoPassword({ label, value, onChange, autoComplete, disabled, minLength }) {
  const [visible, setVisible] = useState(false);
  return <label>{label}
    <span className="bb-password-field">
      <input type={visible ? "text" : "password"} value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} required minLength={minLength} maxLength={72} disabled={disabled} />
      <button type="button" className="bb-password-eye" aria-label={`${visible ? "Ocultar" : "Mostrar"} ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible(v => !v)}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
    </span>
  </label>;
}

function PerfilPersonal({ usuario, photoKey, onSaved }) {
  const { editarPerfil } = useAuth();
  const [nombre, setNombre] = useState(usuario.nombre || "");
  const [email, setEmail] = useState(usuario.email || "");
  const [actual, setActual] = useState("");
  const [saving, setSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState(false);
  const cambiaCorreo = email.trim().toLowerCase() !== usuario.email.toLowerCase();
  const cambiaPerfil = nombre.trim() !== usuario.nombre || cambiaCorreo;
  const perfilLock = useRef(false);
  async function guardarPerfil(e) {
    e.preventDefault();
    if (perfilLock.current || !cambiaPerfil) return;
    perfilLock.current = true; setSaving(true); setProfileMessage(""); setProfileError(false);
    try {
      const actualizado = await editarPerfil({ nombre: nombre.trim(), email: email.trim().toLowerCase(), ...(cambiaCorreo ? { password_actual: actual } : {}) });
      setNombre(actualizado.nombre); setEmail(actualizado.email); setActual("");
      setProfileMessage("Información personal actualizada.");
    } catch (err) {
      setProfileError(true); setProfileMessage(err.message);
    } finally { perfilLock.current = false; setSaving(false); }
  }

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
      <form className="bb-account-form" onSubmit={guardarPerfil}>
        <label>Nombre completo
          <input required minLength={2} maxLength={80} autoComplete="name" value={nombre} onChange={e => setNombre(e.target.value)} disabled={saving} />
        </label>
        <label>Correo electrónico
          <input type="email" required maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} disabled={saving} />
        </label>
        {cambiaCorreo && <><p>Confirma tu contraseña para cambiar el correo de inicio de sesión.</p><CampoPassword label="Contraseña actual" value={actual} onChange={setActual} autoComplete="current-password" disabled={saving} /></>}
        <button type="submit" className="bb-general-primary" disabled={saving || !cambiaPerfil || (cambiaCorreo && !actual)}><Save size={18}/> {saving ? "Guardando…" : "Guardar información personal"}</button>
        <button type="button" className="bb-general-secondary" disabled={saving || !cambiaPerfil} onClick={() => { setNombre(usuario.nombre); setEmail(usuario.email); setActual(""); setProfileMessage(""); }}>Descartar cambios del perfil</button>
        {profileMessage && <p role={profileError ? "alert" : "status"} className={profileError ? "bb-account-error" : "bb-perfil-message"}>{profileMessage}</p>}
      </form>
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
        <Save size={18} /> Guardar fotografía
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
        Descartar cambios de fotografía
      </button>
      {message && (
        <p role="status" className="bb-perfil-message">
          {message}
        </p>
      )}
    </>
  );
}

function CambiarPassword() {
  const { editarPassword } = useAuth();
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [busy, setBusy] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState(false);
  const lock = useRef(false);
  async function guardar(e) {
    e.preventDefault();
    if (lock.current) return;
    setMensaje(""); setError(true);
    if (nueva !== confirmacion) { setMensaje("Las contraseñas nuevas no coinciden."); return; }
    if (nueva.length < 8 || new TextEncoder().encode(nueva).length > 72) { setMensaje("Usa al menos 8 caracteres y no más de 72 bytes."); return; }
    if (actual === nueva) { setMensaje("La nueva contraseña debe ser diferente de la actual."); return; }
    lock.current = true; setBusy(true);
    try {
      await editarPassword(actual, nueva);
      setActual(""); setNueva(""); setConfirmacion(""); setError(false);
      setMensaje("Contraseña actualizada. Utiliza la nueva la próxima vez que inicies sesión.");
    } catch (err) { setMensaje(err.message); }
    finally { lock.current = false; setBusy(false); }
  }
  return <form className="bb-account-form" onSubmit={guardar}>
    <p>Protege tu cuenta con una contraseña diferente de las que utilizas en otros servicios.</p>
    <CampoPassword label="Contraseña actual" value={actual} onChange={setActual} autoComplete="current-password" disabled={busy}/>
    <CampoPassword label="Nueva contraseña" value={nueva} onChange={setNueva} autoComplete="new-password" disabled={busy} minLength={8}/>
    <CampoPassword label="Confirmar nueva contraseña" value={confirmacion} onChange={setConfirmacion} autoComplete="new-password" disabled={busy} minLength={8}/>
    <p>Al menos 8 caracteres. No compartas tu contraseña.</p>
    <button type="submit" className="bb-general-primary" disabled={busy || !actual || !nueva || !confirmacion}><Lock size={18}/> {busy ? "Guardando…" : "Cambiar contraseña"}</button>
    {mensaje && <p role={error ? "alert" : "status"} className={error ? "bb-account-error" : "bb-perfil-message"}>{mensaje}</p>}
  </form>;
}

export default function AjustesGenerales({ onClose, initialPage = "" } = {}) {
  const { usuario, rolActivo } = useAuth();
  return <AjustesCuenta key={`${rolActivo}-${usuario?.id ?? "invitado"}`} onClose={onClose} initialPage={initialPage} />;
}

function AjustesCuenta({ onClose, initialPage }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { usuario, autenticado, cerrarSesion, rolActivo } = useAuth();
  const accountId = usuario?.id ?? usuario?.email;
  const photoKey =
    autenticado && accountId != null && accountId !== ""
      ? `biteback-foto-perfil-${accountId}`
      : null;
  const [, refreshPhoto] = useState(0);
  const [page, setPage] = useState(() => initialPage === "perfil" ? "perfil" : "");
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
    if (page === "perfil" && initialPage === "perfil" && onClose) {
      onClose();
    } else if (page) {
      setPage("");
      setNotice("");
    } else if (onClose) {
      onClose();
    } else navigate(location.state?.from || "/", { replace: true });
  };
  const login = () => navigate("/login", { state: { rol: rolActivo, desde: "/ajustes" } });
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
              <p>{rolActivo === "comerciante" ? "Cuenta de vendedor" : "Cuenta de comprador"}</p>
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
            {page === "clave" && (autenticado ? (
              <CambiarPassword key={`${rolActivo}-${accountId}`} />
            ) : (
              <><p>Inicia sesión para administrar tu cuenta.</p><button className="bb-general-primary" onClick={login}>Iniciar sesión</button></>
            ))}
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
                navigate("/login", { replace: true, state: { rol: rolActivo, desde: "/ajustes" } });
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
