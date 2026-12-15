import { crearProducto, categoriasAPI, fechaLocal, horario, descuentoActual, fotoComprimida } from "../../services/productosVendedor";
import { useAuth } from "../../context/AuthContext";
import { listarEstablecimientos } from "../../services/establecimientos";
import AjustesGenerales from "../compartido/AjustesGenerales";
import BienvenidaPerfil from "../compartido/BienvenidaPerfil";
import "./PanelAjustesVendedor.css";
import MapaUbicacion, { validPoint } from "./MapaUbicacion";
import Ajustes, { loadBusiness } from "./Ajustes";
import Pedidos from "./Pedidos";
import React, { useRef, useState, useEffect } from "react";
import MisProductos from "./MisProductos";
import "./HomeVendedor.css";
import ThemeSwitch from "../../components/compartido/ThemeSwitch";
import Logo from "../../components/compartido/Logo";
import {
  ArrowLeft,
  Menu,
  Settings,
  Plus,
  Package,
  ClipboardList,
  ChevronRight,
  Camera,
  ImagePlus,
  MapPin,
  Clock3,
  Minus,
  Check,
  Store,
  ShoppingBag,
  AlertTriangle,
} from "lucide-react";

function StatusBar() {
  return (
    <div className="status">
      <span>9:41</span>
      <span className="status-icons">●●●　◖　▰</span>
    </div>
  );
}

function Header({ title, onBack, right, onMenu }) {
  return (
    <header className="header">
      {onBack ? (
        <button className="icon-button" onClick={onBack} aria-label="Volver">
          <ArrowLeft size={20} />
        </button>
      ) : (
        <button type="button" className="icon-button" onClick={onMenu} aria-label="Ajustes generales" aria-haspopup="dialog">
          <Menu size={20} />
        </button>
      )}
      <strong>{title}</strong>
      {right || (
        <button className="icon-button" aria-label="Ajustes">
          <Settings size={20} />
        </button>
      )}
    </header>
  );
}

function Home({ onPublish, onProducts, onOrders, onSettings, onBuyer }) {
  const [drawer, setDrawer] = useState("closed");
  const [drawerPage, setDrawerPage] = useState("");
  const drawerTrigger = useRef(null);

  function openDrawer(page = "") {
    drawerTrigger.current = document.activeElement;
    setDrawerPage(page);
    setDrawer("open");
  }
  const homeRef = useRef(null);
  const drawerRef = useRef(null);
  const drawerVisible = drawer !== "closed";

  function closeDrawer() {
    setDrawer(current => current === "open" ? "closing" : current);
  }

  useEffect(() => {
    if (!drawerVisible) return;
    const background = homeRef.current;
    const panel = drawerRef.current;
    const trigger = drawerTrigger.current || background?.querySelector('[aria-label="Ajustes generales"]');
    if (background) background.inert = true;
    panel?.focus({ preventScroll: true });
    return () => {
      if (background) background.inert = false;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [drawerVisible]);

  useEffect(() => {
    if (drawer !== "closing") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setDrawer("closed"), reduced ? 0 : 300);
    return () => window.clearTimeout(timer);
  }, [drawer]);

  function handleDrawerKey(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeDrawer();
      return;
    }
    if (e.key !== "Tab") return;
    const controls = Array.from(drawerRef.current?.querySelectorAll(
      'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]'
    ) || []).filter(el => el.getClientRects().length && el.tabIndex >= 0);
    if (!controls.length) { e.preventDefault(); return; }
    const first = controls[0];
    const last = controls[controls.length - 1];
    const active = document.activeElement;
    if (!controls.includes(active) || (e.shiftKey && active === first) || (!e.shiftKey && active === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }
  const [notice, setNotice] = useState("");
  const items = [
    { icon: Package, label: "Mis productos" },
    { icon: ClipboardList, label: "Pedidos y recogidas" },
    { icon: Settings, label: "Ajustes del vendedor" },
  ];
  return (
    <>
      <div className="bb-vendor-home-layer" ref={homeRef}>
      <Header
        title="Inicio"
        onMenu={() => openDrawer()}
        right={<ThemeSwitch />}
      />
      <main className="home-content">
        <section className="brand">
  <Logo />
  <p>Buena comida. Nuevas oportunidades.</p>
</section>
        <div className="mode-switch">
          <button type="button" onClick={onBuyer}>
            <ShoppingBag size={17} />
            Comprador
          </button>
          <button type="button" className="selected" aria-pressed={true}>
            <Store size={17} />
            Vendedor
          </button>
        </div>
        <button className="add-card" onClick={onPublish}>
          <span className="plus-circle">
            <Plus size={22} />
          </span>
          <strong>Agregar productos</strong>
          <small>Crea un paquete y dale una segunda oportunidad.</small>
        </button>
        <section className="business">
          <h2>Tu negocio</h2>
          <div className="menu-list">
            {items.map(({ icon: Icon, label }) => (
              <button
                className="menu-row"
                key={label}
                onClick={() => {
                  if (label === "Mis productos") {
                    onProducts();
                  } else if (label === "Pedidos y recogidas") {
                    onOrders();
                  } else if (label === "Ajustes del vendedor") {
                    onSettings();
                  } else {
                    setNotice(`${label}: sección de demostración`);
                  }
                }}
              >
                <span className="menu-icon">
                  <Icon size={18} />
                </span>
                <span>{label}</span>
                <ChevronRight size={17} className="chevron" />
              </button>
            ))}
          </div>
        </section>
        {notice && <p className="notice">{notice}</p>}
        <BienvenidaPerfil rol="comerciante" onOpen={() => openDrawer("perfil")} />
      </main>
      </div>
      {drawerVisible && (
        <div className={`bb-vendor-drawer-layer${drawer === "closing" ? " is-closing" : ""}`}>
          <div className="bb-vendor-drawer-backdrop" aria-hidden="true" onClick={closeDrawer} />
          <aside
            className="bb-vendor-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Ajustes generales"
            tabIndex={-1}
            ref={drawerRef}
            onKeyDown={handleDrawerKey}
          >
            <AjustesGenerales onClose={closeDrawer} initialPage={drawerPage} />
          </aside>
        </div>
      )}
    </>
  );
}

function Publish({ onBack, onSettings, business, hidden, token }) {
  const [name, setName] = useState("Caja sorpresa de panadería");
  const [category, setCategory] = useState("Panadería");
  const [original, setOriginal] = useState("150");
  const [fecha, setFecha] = useState(fechaLocal);
  const [savingOffer, setSavingOffer] = useState(false);
  const guard = useRef(false);
  const [units, setUnits] = useState(5);
  const [from, setFrom] = useState("19:30");
  const [until, setUntil] = useState("21:00");
  const [photos, setPhotos] = useState([]);
  const [published, setPublished] = useState(false);
  const [warning, setWarning] = useState(null);
  const showWarning = (title, message, Icon = AlertTriangle) =>
    setWarning({ title, message, Icon });
  const fileInput = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  useEffect(() => {
    if (cameraOpen && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOpen]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  const discount = descuentoActual(`${fecha}T${until}:00`);
  const price = Number((Number(original || 0) * (100-discount)/100).toFixed(2));
  const saving = Math.max(0, Number(original || 0) - price);
  const openCamera = async () => {
    if (photos.length >= 3) {
      showWarning(
        "Límite de fotografías alcanzado",
        "Puedes agregar hasta 3 fotografías por paquete. Quita una para añadir otra.",
        Camera,
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });

      streamRef.current = stream;
      setCameraOpen(true);
    } catch (error) {
      showWarning(
        "No se pudo acceder a la cámara",
        "Revisa los permisos del navegador o sube una fotografía desde la galería.",
        Camera,
      );
    }
  };

  const closeCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };
  const takePhoto = () => {
    const video = videoRef.current;

    if (!video || !video.videoWidth || photos.length >= 3) return;

    const canvas = document.createElement("canvas");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;

        const file = new File([blob], `foto-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });

        setPhotos((old) => {
          if (old.length >= 3) return old;

          return [...old, { file, url: URL.createObjectURL(file) }];
        });

        closeCamera();
      },
      "image/jpeg",
      0.9,
    );
  };
  const addPhotos = (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    const available = 3 - photos.length;
    if (files.length > available) {
      showWarning(
        "Límite de fotografías alcanzado",
        "Solo puedes tener 3 fotografías. Selecciona una cantidad menor o elimina alguna de las actuales.",
        Camera,
      );
      return;
    }
    const selected = files;
    setPhotos((old) => [
      ...old,
      ...selected.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  };
  const removePhoto = (index) =>
    setPhotos((old) => old.filter((_, i) => i !== index));

  const submit = async (e) => {
    e.preventDefault();
    if (guard.current) return;

    if (!business.id || !business.name?.trim() || !business.address?.trim()) {
      showWarning(
        "Completa la información de tu negocio",
        "Configura el nombre y la dirección en Ajustes antes de publicar.",
        Store,
      );
      return;
    }

    if (!name.trim()) {
      showWarning(
        "Completa el nombre del producto",
        "Escribe un nombre para identificar tu paquete.",
        Package,
      );
      return;
    }

    if (
      Number(original) <= 0 ||
      Number(price) <= 0 ||
      Number(price) > Number(original) ||
      !Number.isFinite(Number(original)) ||
      !Number.isFinite(Number(price))
    ) {
      showWarning(
        "Revisa los precios",
        "Ambos precios deben ser mayores que cero y el precio con descuento no puede superar al original.",
      );
      return;
    }

    if (!Number.isInteger(Number(units)) || Number(units) <= 0) {
      showWarning(
        "Revisa las unidades disponibles",
        "Agrega una cantidad entera mayor que cero.",
        Package,
      );
      return;
    }

    if (photos.length === 0) {
      showWarning(
        "¡Falta una fotografía!",
        "Agrega al menos una fotografía de tu paquete antes de publicar la oferta.",
        Camera,
      );
      return;
    }

    guard.current = true; setSavingOffer(true);
    try {
      const tiempos = horario(fecha, from, until);
      const images = await Promise.all(photos.map(({file}) => fotoComprimida(file)));
      await crearProducto(token, {establecimiento_id:business.id, nombre:name.trim(), categoria:categoriasAPI[category] || category, precio_original:Number(original), stock:Number(units), fotos:images, ...tiempos});
      setPublished(true);
    } catch (error) {
      showWarning("No se pudo guardar la oferta", error.message);
    } finally { guard.current = false; setSavingOffer(false); }

  };

  return (
    <div style={{ display: hidden ? "none" : "contents" }}>
      <div className="publish-header">
        <Header
          title="Publicar paquete de comida"
          onBack={onBack}
          right={
            <button
              type="button"
              className="icon-button"
              onClick={() => {
                closeCamera();
                onSettings();
              }}
              aria-label="Ajustes"
            >
              <Settings size={20} />
            </button>
          }
        />
        <span className="draft">BORRADOR</span>
      </div>
      <form className="publish-scroll" onSubmit={submit} noValidate>
        <section className="form-section">
          <div className="section-heading">
            <h2>Fotos del paquete</h2>
            <span>{photos.length} de 3</span>
          </div>
          <div className="photo-grid">
            <button type="button" className="photo-main" onClick={openCamera}>
              {photos[0] ? (
                <img src={photos[0].url} alt="Foto del paquete" />
              ) : (
                <>
                  <Camera size={23} />
                  <b>Tomar foto</b>
                </>
              )}
            </button>
            {[1, 2].map((i) => (
              <button
                type="button"
                className="photo-slot"
                key={i}
                onClick={openCamera}
              >
                {photos[i] ? (
                  <img src={photos[i].url} alt={`Foto ${i + 1}`} />
                ) : (
                  <ImagePlus size={20} />
                )}
              </button>
            ))}
          </div>
          {photos.length > 0 && (
            <div className="photo-actions">
              {photos.map((p, i) => (
                <button
                  type="button"
                  key={p.url}
                  onClick={() => removePhoto(i)}
                >
                  Quitar foto {i + 1} ×
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="gallery-link"
            onClick={() => {
              if (photos.length >= 3) {
                showWarning(
                  "Límite de fotografías alcanzado",
                  "Quita una fotografía para agregar otra.",
                  Camera,
                );
              } else {
                fileInput.current?.click();
              }
            }}
          >
            <ImagePlus size={17} />
            Subir desde galería
          </button>
          <input
            ref={fileInput}
            className="hidden"
            type="file"
            accept="image/*"
            multiple
            onChange={addPhotos}
          />
          <p className="hint">Muestra cómo se ve la porción real</p>
          {cameraOpen && (
            <div className="camera-overlay">
              <div className="camera-modal">
                <h2>Tomar fotografía</h2>

                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="camera-video"
                />

                <button
                  type="button"
                  className="camera-capture"
                  onClick={takePhoto}
                >
                  <Camera size={22} />
                  Capturar foto
                </button>

                <button
                  type="button"
                  className="camera-cancel"
                  onClick={closeCamera}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
          <input
            id="cameraInput"
            className="hidden"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={addPhotos}
          />
        </section>

        <section className="form-section offer-section">
          <h2>Datos de la oferta</h2>
          <label className="field-label">
            Nombre del paquete o platillo
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <div className="field-label">
            Categoría
            <div className="chips">
              {[
                "Panadería",
                "Comida corrida",
                "Cafetería",
                "Postres",
                "Frescos",
              ].map((c) => (
                <button
                  type="button"
                  key={c}
                  className={category === c ? "chip active" : "chip"}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="price-grid">
            <label className="field-label">
              Precio original
              <input
                type="number"
                min="0"
                step="0.01"
                value={original}
                onChange={(e) => setOriginal(e.target.value)}
              />
            </label>
            <label className="field-label">
              Precio actual estimado (automático)
              <input
                className="discount-input"
                type="number"
                min="0"
                step="0.01"
                value={price}
                readOnly
              />
            </label>
          </div>
          <p className="saving">
            <b>{discount}% de descuento</b>
            <span>· Ahorran ${saving.toFixed(2)} por paquete</span>
          </p>
          <div className="units-row">
            <div>
              <b>Unidades disponibles</b>
              <small>Paquetes para rescatar</small>
            </div>
            <div className="stepper">
              <button
                type="button"
                onClick={() => setUnits((n) => Math.max(1, n - 1))}
              >
                <Minus size={17} />
              </button>
              <b>{units}</b>
              <button type="button" onClick={() => setUnits((n) => n + 1)}>
                <Plus size={17} />
              </button>
            </div>
          </div>
        </section>

        <section className="form-section location-section">
          <h2>Ubicación de recogida</h2>
          {!hidden && validPoint(business.latitude, business.longitude) ? (
            <MapaUbicacion
              latitude={business.latitude}
              longitude={business.longitude}
            />
          ) : (
            <div className="map-placeholder">
              <MapPin size={30} />
              <span>Selecciona el punto de recogida en Ajustes</span>
            </div>
          )}
          <div className="address">
            <b>{business.name || "Negocio sin configurar"}</b>
            <span>
              {business.address ||
                "Agrega una dirección en Información de tienda"}
            </span>
            <button
              type="button"
              onClick={() => {
                closeCamera();
                onSettings();
              }}
            >
              Cambiar ubicación
            </button>
          </div>
        </section>

        <section className="form-section schedule-section">
          <h2>¿A qué hora se puede recoger?</h2>
          <label className="field-label">Fecha de recogida<input type="date" min={fechaLocal()} value={fecha} onChange={e=>setFecha(e.target.value)} /></label>
          <div className="chips schedule-chips">
            {["Hoy por la tarde", "Al cerrar", "Mañana"].map((x, i) => (
              <button
                type="button"
                className="chip"
                key={x}
                onClick={() => {
                  const dia = new Date();
                  if (i === 2) dia.setDate(dia.getDate()+1);
                  setFecha(fechaLocal(dia));
                  if (i === 0) {
                    setFrom("19:30");
                    setUntil("21:00");
                  } else if (i === 1) {
                    setFrom("20:00");
                    setUntil("21:00");
                  } else {
                    setFrom("10:00");
                    setUntil("12:00");
                  }
                }}
              >
                {x}
              </button>
            ))}
          </div>
          <div className="price-grid time-grid">
            <label className="field-label">
              Desde
              <input
                type="time"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label className="field-label">
              Hasta
              <input
                type="time"
                value={until}
                onChange={(e) => setUntil(e.target.value)}
              />
            </label>
          </div>
          <p className="hint">
            <Clock3 size={14} /> {fecha} · {from} a {until}. Publica solo lo que
            podrás entregar en este horario.
          </p>
        </section>
      </form>
      <div className="bottom-bar">
        <button className="publish-button" type="submit" onClick={submit} disabled={savingOffer}>
          {savingOffer ? "Publicando…" : "Publicar oferta"} <ChevronRight size={20} />
        </button>
      </div>
      {warning && !hidden && (
        <div className="bb-publish-warning-overlay">
          <div
            className="bb-publish-warning-card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="bb-warning-title"
            aria-describedby="bb-warning-message"
            onKeyDown={(e) => {
              if (e.key === "Escape") setWarning(null);
            }}
          >
            <span className="bb-publish-warning-icon">
              <warning.Icon size={30} aria-hidden="true" />
            </span>
            <h2 id="bb-warning-title">{warning.title}</h2>
            <p id="bb-warning-message">{warning.message}</p>
            {warning.title === "¡Falta una fotografía!" && (
              <div className="bb-publish-warning-tip">
                <ImagePlus size={20} aria-hidden="true" /> Una buena fotografía
                ayuda a los compradores a elegir tu producto.
              </div>
            )}
            <button type="button" autoFocus onClick={() => setWarning(null)}>
              Entendido
            </button>
          </div>
        </div>
      )}
      {published && (
        <div className="success-overlay">
          <div className="success-card">
            <span className="success-icon">
              <Check size={26} />
            </span>
            <h2>¡Oferta lista!</h2>
            <p>Tu paquete “{name}” se ha publicado correctamente.</p>
            <button
              onClick={() => {
                setPublished(false);
                onBack();
              }}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HomeVendedor({ setRole }) {
  const { usuario, token } = useAuth();
  if (!token || usuario?.rol !== "comerciante") return <div className="app-shell"><div className="phone"><StatusBar /><main className="home-content"><p>Inicia sesión como vendedor.</p><button className="publish-button" onClick={() => setRole("comprador")}>Volver</button></main></div></div>;
  return <PanelVendedor key={usuario.id} setRole={setRole} userId={usuario.id} token={token} />;
}

function PanelVendedor({ setRole, userId, token }) {
  const [screen, setScreen] = useState("home");
  const [business, setBusiness] = useState(() => loadBusiness(userId));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError("");
    listarEstablecimientos(token).then(rows => {
      if (active) setBusiness(loadBusiness(userId, rows[0] ?? null));
    }).catch(err => { if (active) setLoadError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, userId, attempt]);
  const [settingsFrom, setSettingsFrom] = useState("home");

  const openSettings = (from) => {
    setSettingsFrom(from);
    setScreen("settings");
  };

  const closeSettings = () => {
    setScreen(settingsFrom);
  };

  if (loading || loadError) return <div className="app-shell"><div className="phone"><StatusBar /><main className="home-content">
    <h2>Mi establecimiento</h2>
    <p role={loadError ? "alert" : "status"}>{loadError || "Consultando tu negocio…"}</p>
    {loadError && <button className="publish-button" onClick={() => setAttempt(n => n + 1)}>Reintentar</button>}
    <button className="icon-button" aria-label="Volver a comprador" onClick={() => setRole("comprador")}><ArrowLeft size={20} /></button>
  </main></div></div>;

  return (
    <div className="app-shell">
      <div className="phone">
        <StatusBar />

        {screen === "home" && (
          <Home
            onPublish={() => setScreen("publish")}
            onProducts={() => setScreen("products")}
            onOrders={() => setScreen("orders")}
            onSettings={() => openSettings("home")}
            onBuyer={() => setRole("comprador")}
          />
        )}

        {(screen === "publish" ||
          (screen === "settings" && settingsFrom === "publish")) && (
          <Publish
            onBack={() => setScreen("home")}
            onSettings={() => openSettings("publish")}
            business={business}
            token={token}
            hidden={screen !== "publish"}
          />
        )}

        {screen === "products" && (
          <MisProductos
            token={token}
            business={business}
            onBack={() => setScreen("home")}
            onPublish={() => setScreen("publish")}
          />
        )}
        {screen === "orders" && <Pedidos onBack={() => setScreen("home")} />}
        {screen === "settings" && <Ajustes onBack={closeSettings} business={business} token={token} userId={userId} onSaved={setBusiness} />}
        <div className="home-indicator" />
      </div>
    </div>
  );
}
