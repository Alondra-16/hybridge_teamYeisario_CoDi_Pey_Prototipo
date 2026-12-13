import MapaUbicacion, { validPoint } from "./MapaUbicacion";
import Ajustes, { loadBusiness } from "./Ajustes";
import Pedidos from "./Pedidos";
import React, { useRef, useState, useEffect } from "react";
import MisProductos from "./MisProductos";
import "./HomeVendedor.css";
import ThemeSwitch from "../../components/compartido/ThemeSwitch";
import Logo from "../../components/compartido/Logo";
import { useAuth } from "../../context/AuthContext";
import {
  obtenerMisEstablecimientos,
  crearEstablecimiento,
} from "../../services/establecimientos";
import { crearProducto } from "../../services/productos";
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
      <span className="status-icons">●●● ◖ ▰</span>
    </div>
  );
}

function Header({ title, onBack, right }) {
  return (
    <header className="header">
      {onBack ? (
        <button className="icon-button" onClick={onBack} aria-label="Volver">
          <ArrowLeft size={20} />
        </button>
      ) : (
        <button className="icon-button" aria-label="Menú">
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
  const [notice, setNotice] = useState("");
  const items = [
    { icon: Package, label: "Mis productos" },
    { icon: ClipboardList, label: "Pedidos y recogidas" },
    { icon: Settings, label: "Ajustes" },
  ];
  return (
    <>
      <Header
        title="Inicio"
        right={
          <div className="bb-header-actions">
            <ThemeSwitch />
            <button
              type="button"
              className="icon-button"
              onClick={onSettings}
              aria-label="Información de tienda"
            >
              <Settings size={20} />
            </button>
          </div>
        }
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
                  } else if (label === "Ajustes") {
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
      </main>
    </>
  );
}

function construirCaducaEn(horaHasta) {
  const [hh, mm] = (horaHasta || "23:00").split(":").map(Number);
  const fecha = new Date();
  fecha.setHours(hh || 23, mm || 0, 0, 0);
  if (fecha <= new Date()) {
    fecha.setDate(fecha.getDate() + 1);
  }
  return fecha.toISOString();
}

function Publish({ onBack, onSettings, business, hidden, token, establecimientoId, onEstablecimientoCreado }) {
  const [name, setName] = useState("Caja sorpresa de panadería");
  const [category, setCategory] = useState("Panadería");
  const [original, setOriginal] = useState("150");
  const [price, setPrice] = useState("60");
  const [units, setUnits] = useState(5);
  const [from, setFrom] = useState("19:30");
  const [until, setUntil] = useState("21:00");
  const [photos, setPhotos] = useState([]);
  const [published, setPublished] = useState(false);
  const [guardando, setGuardando] = useState(false);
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

  const discount =
    original && Number(original) > 0
      ? Math.max(
          0,
          Math.round((1 - Number(price || 0) / Number(original)) * 100),
        )
      : 0;
  const saving = Math.max(0, Number(original || 0) - Number(price || 0));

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
    const scale = Math.min(1, 800 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);

    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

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
      0.75,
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
    setPhotos((old) => [
      ...old,
      ...files.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  };

  const removePhoto = (index) =>
    setPhotos((old) => old.filter((_, i) => i !== index));

  const submit = async (e) => {
    e.preventDefault();
    if (guardando) return;

    if (!token) {
      showWarning(
        "Inicia sesión como comerciante",
        "Necesitas iniciar sesión con una cuenta de comercio para publicar ofertas.",
        Store,
      );
      return;
    }

    if (!business.name?.trim() || !business.address?.trim()) {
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

    setGuardando(true);
    try {
      let idNegocio = establecimientoId;

      if (!idNegocio) {
        const existentes = await obtenerMisEstablecimientos(token);
        if (Array.isArray(existentes) && existentes.length > 0) {
          idNegocio = existentes[0].id;
        } else {
          const creado = await crearEstablecimiento(
            {
              nombre: business.name.trim(),
              direccion: business.address.trim(),
              telefono: business.phone || null,
              lat: business.latitude ?? null,
              lng: business.longitude ?? null,
            },
            token,
          );
          idNegocio = creado.id;
        }
        onEstablecimientoCreado?.(idNegocio);
      }

      const primeraImagen = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(photos[0].file);
      });

      await crearProducto(
        {
          establecimiento_id: idNegocio,
          nombre: name.trim(),
          descripcion: `Horario de recogida: ${from} - ${until}`,
          categoria: category,
          imagen_url: primeraImagen,
          precio_original: Number(original),
          stock: Number(units),
          caduca_en: construirCaducaEn(until),
        },
        token,
      );

      setPublished(true);
    } catch (error) {
      console.error(error);
      showWarning(
        "No se pudo guardar la oferta",
        error.message || "Verifica tu conexión con el servidor e inténtalo nuevamente.",
      );
    } finally {
      setGuardando(false);
    }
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
              Precio con descuento
              <input
                className="discount-input"
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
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
          <div className="chips schedule-chips">
            {["Hoy por la tarde", "Al cerrar", "Mañana"].map((x, i) => (
              <button
                type="button"
                className="chip"
                key={x}
                onClick={() => {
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
            <Clock3 size={14} /> Hoy · {from} a {until}. Publica solo lo que
            podrás entregar en este horario.
          </p>
        </section>
      </form>
      <div className="bottom-bar">
        <button className="publish-button" type="submit" onClick={submit} disabled={guardando}>
          {guardando ? "Publicando..." : "Publicar oferta"} <ChevronRight size={20} />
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
  const { token } = useAuth();
  const [screen, setScreen] = useState("home");
  const [business, setBusiness] = useState(loadBusiness);
  const [settingsFrom, setSettingsFrom] = useState("home");
  const [establecimientoId, setEstablecimientoId] = useState(null);

  useEffect(() => {
    if (!token) return;
    obtenerMisEstablecimientos(token)
      .then((lista) => {
        if (Array.isArray(lista) && lista.length > 0) {
          setEstablecimientoId(lista[0].id);
        }
      })
      .catch((err) => console.error("Error cargando establecimiento:", err));
  }, [token]);

  const openSettings = (from) => {
    setSettingsFrom(from);
    setScreen("settings");
  };

  const closeSettings = () => {
    setBusiness(loadBusiness());
    setScreen(settingsFrom);
  };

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
            hidden={screen !== "publish"}
            token={token}
            establecimientoId={establecimientoId}
            onEstablecimientoCreado={setEstablecimientoId}
          />
        )}

        {screen === "products" && (
          <MisProductos
            onBack={() => setScreen("home")}
            onPublish={() => setScreen("publish")}
            establecimientoId={establecimientoId}
          />
        )}
        {screen === "orders" && (
          <Pedidos
            onBack={() => setScreen("home")}
            establecimientoId={establecimientoId}
          />
        )}
        {screen === "settings" && <Ajustes onBack={closeSettings} />}
        <div className="home-indicator" />
      </div>
    </div>
  );
}