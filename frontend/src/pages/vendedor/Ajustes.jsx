import { useState, useEffect, useRef } from "react";
import { ArrowLeft, Store, MapPin, Clock, Phone, Bell, CheckCircle, Save, Camera, ImagePlus, Trash2 } from "lucide-react";
import "./Ajustes.css";
import MapaUbicacion from "./MapaUbicacion";

const STORAGE_KEY = "biteback_business";
const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const initial = {
  photo: "", name: "", category: "Panadería", description: "", address: "", latitude: null, longitude: null,
  days: ["Lun", "Mar", "Mié", "Jue", "Vie"], from: "09:00", until: "21:00",
  phone: "", email: "", orderAlerts: true, pickupAlerts: true,
};

export function loadBusiness() {
  try {
    return { ...initial, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
  } catch {
    return { ...initial };
  }
}

// Reduce el tamaño de la foto antes de guardarla en localStorage.
function compressPhoto(image) {
  const width = image.videoWidth || image.naturalWidth;
  const height = image.videoHeight || image.naturalHeight;
  if (!width || !height) throw new Error("Imagen no disponible");
  const scale = Math.min(1, 800 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

function CameraModal({ onClose, onCapture }) {
  const video = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    let stream;
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error();
        const result = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (!active) { result.getTracks().forEach(t => t.stop()); return; }
        stream = result;
        video.current.srcObject = stream;
        await video.current.play();
      } catch {
        stream?.getTracks().forEach(t => t.stop());
        if (active) setError("No se pudo abrir la cámara. Revisa los permisos o usa la galería.");
      }
    }
    start();
    return () => { active = false; stream?.getTracks().forEach(t => t.stop()); };
  }, []);
  return <div className="aj-overlay"><div className="aj-modal aj-camera-modal" role="dialog" aria-modal="true" aria-label="Fotografía del negocio">
    <h3>Tomar fotografía</h3>
    <video ref={video} autoPlay muted playsInline onLoadedData={() => setReady(true)} />
    {error && <p className="aj-error" role="alert">{error}</p>}
    <button type="button" className="aj-save" disabled={!ready || !!error} onClick={() => {
      try { onCapture(compressPhoto(video.current)); } catch { setError("No se pudo capturar la fotografía."); }
    }}><Camera size={18} /> Capturar fotografía</button>
    <button type="button" className="aj-cancel" onClick={onClose}>Cancelar</button>
  </div></div>;
}

export default function Ajustes({ onBack }) {
  const [saved, setSaved] = useState(loadBusiness);
  const [draft, setDraft] = useState(() => ({ ...saved }));
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [mapBusy, setMapBusy] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const photoInput = useRef(null);
  const photoRequest = useRef(0);
  useEffect(() => () => { photoRequest.current++; }, []);
  const choosePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { setPhotoError("Selecciona una imagen válida."); return; }
    const token = ++photoRequest.current;
    setPhotoBusy(true); setPhotoError("");
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const photo = compressPhoto(image);
      if (token === photoRequest.current) setDraft(old => ({ ...old, photo }));
    } catch {
      if (token === photoRequest.current) setPhotoError("No se pudo abrir la imagen. Prueba con JPG o PNG.");
    } finally {
      URL.revokeObjectURL(url);
      if (token === photoRequest.current) setPhotoBusy(false);
    }
  };
  const update = (key, value) => setDraft((old) => ({ ...old, [key]: value }));
  const toggleDay = (day) => setDraft((old) => ({
    ...old, days: old.days.includes(day) ? old.days.filter((d) => d !== day) : [...old.days, day],
  }));
  const submit = (e) => {
    e.preventDefault();
    if (mapBusy || photoBusy || cameraOpen) return;
    setError("");
    if (!draft.name.trim() || !draft.address.trim()) {
      setError("Escribe el nombre y la dirección del negocio."); return;
    }
    if (!draft.days.length || !draft.from || !draft.until || draft.from >= draft.until) {
      setError("Selecciona días de atención y un horario válido del mismo día."); return;
    }
    try {
      const updated = { ...draft, name: draft.name.trim(), address: draft.address.trim() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setSaved(updated); setDraft(updated); setSuccess(true);
    } catch {
      setError("No se pudieron guardar los ajustes. Intenta nuevamente.");
    }
  };

  return (
    <div className="aj-container">
      <header className="aj-header">
        <button type="button" onClick={onBack} aria-label="Volver"><ArrowLeft size={22} /></button>
        <h2>Ajustes del negocio</h2>
      </header>
      <div className="aj-profile">
        <div className="aj-avatar aj-business-avatar">{draft.photo ? <img src={draft.photo} alt="Fotografía del establecimiento" /> : <Store size={36} />}</div>
        <h3>{saved.name || "Mi establecimiento"}</h3>
        <p>Configura tu negocio en Bite Back</p>
        <input ref={photoInput} type="file" accept="image/*" hidden onChange={choosePhoto} />
        <div className="aj-photo-actions">
          <button type="button" disabled={photoBusy} onClick={() => { setPhotoError(""); setCameraOpen(true); }}><Camera size={17} /> Tomar fotografía</button>
          <button type="button" disabled={photoBusy} onClick={() => photoInput.current?.click()}><ImagePlus size={17} /> Elegir de galería</button>
          {draft.photo && <button type="button" className="aj-photo-delete" disabled={photoBusy} onClick={() => { update("photo", ""); setPhotoError(""); }}><Trash2 size={17} /> Eliminar fotografía</button>}
        </div>
        {photoBusy && <p role="status">Preparando imagen…</p>}
        {photoError && <p className="aj-error" role="alert">{photoError}</p>}
        <p className="aj-hint">Guarda los cambios para conservar la fotografía.</p>
      </div>
      <form onSubmit={submit} className="aj-form">
        <section className="aj-card">
          <h3><Store size={19} /> Información del negocio</h3>
          <label>Nombre del negocio<input required value={draft.name} onChange={(e) => update("name", e.target.value)} placeholder="Ej. Panadería La Espiga" /></label>
          <label>Categoría<select value={draft.category} onChange={(e) => update("category", e.target.value)}>{["Panadería", "Comida corrida", "Cafetería", "Postres", "Frescos", "Otro"].map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Descripción<textarea rows={3} value={draft.description} onChange={(e) => update("description", e.target.value)} placeholder="Cuéntanos sobre tu negocio" /></label>
        </section>
        <section className="aj-card">
          <h3><MapPin size={19} /> Ubicación</h3>
          <label>Dirección del establecimiento<input required disabled={mapBusy} value={draft.address} onChange={(e) => update("address", e.target.value)} placeholder="Calle, número, colonia y ciudad" /></label>
          <MapaUbicacion latitude={draft.latitude} longitude={draft.longitude} address={draft.address} resetVersion={resetVersion} onBusyChange={setMapBusy} onChange={({ lat, lng, address }) => setDraft(old => ({ ...old, latitude: lat, longitude: lng, address: address ?? old.address }))} />
        </section>
        <section className="aj-card">
          <h3><Clock size={19} /> Horarios de atención</h3>
          <div className="aj-days">{DAYS.map((day) => <button type="button" key={day} aria-pressed={draft.days.includes(day)} className={draft.days.includes(day) ? "aj-day aj-active" : "aj-day"} onClick={() => toggleDay(day)}>{day}</button>)}</div>
          <div className="aj-times">
            <label>Desde<input type="time" required value={draft.from} onChange={(e) => update("from", e.target.value)} /></label>
            <label>Hasta<input type="time" required value={draft.until} onChange={(e) => update("until", e.target.value)} /></label>
          </div>
          <p className="aj-hint">Horario general del negocio; no modifica las ofertas existentes.</p>
        </section>
        <section className="aj-card">
          <h3><Phone size={19} /> Datos de contacto</h3>
          <label>Teléfono<input type="tel" value={draft.phone} onChange={(e) => update("phone", e.target.value)} placeholder="Número de contacto" /></label>
          <label>Correo electrónico<input type="email" value={draft.email} onChange={(e) => update("email", e.target.value)} placeholder="correo@ejemplo.com" /></label>
        </section>
        <section className="aj-card">
          <h3><Bell size={19} /> Notificaciones</h3>
          <label className="aj-switch">Avisos de nuevos pedidos<input type="checkbox" checked={draft.orderAlerts} onChange={(e) => update("orderAlerts", e.target.checked)} /></label>
          <label className="aj-switch">Recordatorios de recogida<input type="checkbox" checked={draft.pickupAlerts} onChange={(e) => update("pickupAlerts", e.target.checked)} /></label>
          <p className="aj-hint">Preferencias guardadas; el envío de avisos aún no está conectado.</p>
        </section>
        {error && <p className="aj-error" role="alert">{error}</p>}
        <button type="submit" disabled={mapBusy || photoBusy || cameraOpen} className="aj-save"><Save size={19} /> Guardar cambios</button>
        <button type="button" className="aj-cancel" onClick={() => { photoRequest.current++; setPhotoBusy(false); setPhotoError(""); setDraft({ ...saved }); setError(""); setMapBusy(false); setResetVersion(v => v + 1); }}>Descartar cambios</button>
      </form>
      {cameraOpen && <CameraModal onClose={() => setCameraOpen(false)} onCapture={photo => { update("photo", photo); setCameraOpen(false); }} />}
      {success && <div className="aj-overlay"><div className="aj-modal" role="dialog" aria-modal="true" aria-labelledby="aj-title"><div className="aj-avatar"><CheckCircle size={36} /></div><h3 id="aj-title">¡Ajustes guardados!</h3><p>La información de tu negocio se actualizó en este dispositivo.</p><button type="button" className="aj-save" onClick={() => setSuccess(false)}>Continuar</button></div></div>}
    </div>
  );
}
