import { useState } from "react";
import { ArrowLeft, Store, MapPin, Clock, Phone, Bell, CheckCircle, Save } from "lucide-react";
import "./Ajustes.css";
import MapaUbicacion from "./MapaUbicacion";

const STORAGE_KEY = "biteback_business";
const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const initial = {
  name: "", category: "Panadería", description: "", address: "", latitude: null, longitude: null,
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

export default function Ajustes({ onBack }) {
  const [saved, setSaved] = useState(loadBusiness);
  const [draft, setDraft] = useState(() => ({ ...saved }));
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [mapBusy, setMapBusy] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const update = (key, value) => setDraft((old) => ({ ...old, [key]: value }));
  const toggleDay = (day) => setDraft((old) => ({
    ...old, days: old.days.includes(day) ? old.days.filter((d) => d !== day) : [...old.days, day],
  }));
  const submit = (e) => {
    e.preventDefault();
    if (mapBusy) return;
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
        <div className="aj-avatar"><Store size={32} /></div>
        <h3>{saved.name || "Mi establecimiento"}</h3>
        <p>Configura tu negocio en Bite Back</p>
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
        <button type="submit" disabled={mapBusy} className="aj-save"><Save size={19} /> Guardar cambios</button>
        <button type="button" className="aj-cancel" onClick={() => { setDraft({ ...saved }); setError(""); setMapBusy(false); setResetVersion(v => v + 1); }}>Descartar cambios</button>
      </form>
      {success && <div className="aj-overlay"><div className="aj-modal" role="dialog" aria-modal="true" aria-labelledby="aj-title"><div className="aj-avatar"><CheckCircle size={36} /></div><h3 id="aj-title">¡Ajustes guardados!</h3><p>La información de tu negocio se actualizó en este dispositivo.</p><button type="button" className="aj-save" onClick={() => setSuccess(false)}>Continuar</button></div></div>}
    </div>
  );
}
