import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { LocateFixed, MapPin, Search } from "lucide-react";
import "leaflet/dist/leaflet.css";
import "./MapaUbicacion.css";

const defaultCenter = [19.4326, -99.1332];
const pin = L.divIcon({ className: "bb-map-pin", html: '<span></span>', iconSize: [30, 36], iconAnchor: [15, 34] });
export function validPoint(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}
function MapEvents({ point, onSelect }) {
  const map = useMap();
  useMapEvents({ click(e) { onSelect?.({ lat: e.latlng.lat, lng: e.latlng.wrap().lng }); } });
  useEffect(() => {
    if (point) map.setView([point.lat, point.lng], Math.max(map.getZoom(), 16));
  }, [map, point?.lat, point?.lng]);
  return null;
}
export default function MapaUbicacion({ latitude, longitude, onChange, address = "", onBusyChange, resetVersion = 0 }) {
  const point = validPoint(latitude, longitude) ? { lat: latitude, lng: longitude } : null;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef(0);
  const controller = useRef(null);
  const apiKey = import.meta.env.VITE_GEOAPIFY_KEY;
  const markBusy = (value) => { setBusy(value); onBusyChange?.(value); };
  useEffect(() => {
    request.current++;
    controller.current?.abort();
    setBusy(false);
    setMessage("");
    return () => { request.current++; controller.current?.abort(); };
  }, [resetVersion]);
  const begin = () => {
    controller.current?.abort();
    controller.current = new AbortController();
    markBusy(true);
    setMessage("");
    return ++request.current;
  };
  const lookup = async (kind, params, token) => {
    if (!apiKey) throw new Error("Configura VITE_GEOAPIFY_KEY para buscar direcciones.");
    const query = new URLSearchParams({ ...params, lang: "es", limit: "1", apiKey });
    const response = await fetch(`https://api.geoapify.com/v1/geocode/${kind}?${query}`, { signal: controller.current.signal });
    if (!response.ok) throw new Error("No se pudo consultar la dirección.");
    const data = await response.json();
    if (token !== request.current) return null;
    const result = data.features?.[0]?.properties;
    if (!result?.formatted) throw new Error("No se encontró la dirección. Puedes escribirla manualmente.");
    return result;
  };
  const reverse = async (p, token, precision = "") => {
    onChange?.({ ...p, address: "" });
    try {
      const result = await lookup("reverse", { lat: String(p.lat), lon: String(p.lng) }, token);
      if (token !== request.current || !result) return;
      onChange?.({ ...p, address: result.formatted });
      setMessage(`Dirección aproximada. ${precision} Verifica el número y el punto.`);
    } catch (error) {
      if (token === request.current) setMessage(error.message + " Escribe la dirección manualmente.");
    } finally { if (token === request.current) markBusy(false); }
  };
  const select = (p) => { if (busy) return; reverse(p, begin()); };
  const search = async () => {
    if (!address.trim()) { setMessage("Escribe una dirección primero."); return; }
    const token = begin();
    try {
      const result = await lookup("search", { text: address.trim() }, token);
      if (token !== request.current || !result) return;
      if (!validPoint(result.lat, result.lon)) throw new Error("No se encontraron coordenadas válidas.");
      onChange?.({ lat: result.lat, lng: result.lon, address: result.formatted });
      setMessage("Dirección encontrada. Comprueba que el marcador sea correcto.");
    } catch (error) { if (token === request.current) setMessage(error.message); }
    finally { if (token === request.current) markBusy(false); }
  };
  const locate = () => {
    if (!navigator.geolocation) { setMessage("Este navegador no admite geolocalización."); return; }
    const token = begin();
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (token !== request.current) return;
      reverse({ lat: coords.latitude, lng: coords.longitude }, token, `Precisión GPS: ${Math.round(coords.accuracy)} m.`);
    }, () => {
      if (token !== request.current) return;
      markBusy(false); setMessage("No se pudo obtener la ubicación. Revisa los permisos o selecciona el punto manualmente.");
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  };
  return (
    <div className="bb-map-wrapper">
      {onChange && <button type="button" className="bb-map-search" onClick={search} disabled={busy || !address.trim()}><Search size={18} />Buscar dirección</button>}
      <MapContainer center={point ? [point.lat, point.lng] : defaultCenter} zoom={point ? 16 : 12} className="bb-map" scrollWheelZoom={false}>
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
        <MapEvents point={point} onSelect={onChange ? select : undefined} />
        {point && <Marker position={[point.lat, point.lng]} icon={pin} />}
      </MapContainer>
      {onChange && <button type="button" className="bb-map-locate" onClick={locate} disabled={busy}><LocateFixed size={18} />{busy ? "Consultando ubicación…" : "Usar mi ubicación actual"}</button>}
      <p className="bb-map-hint"><MapPin size={15} />{point ? `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}` : "Sin punto seleccionado. Toca el mapa para elegirlo."}</p>
      {message && <p className="bb-map-hint" role="status">{message}</p>}
      {onChange && <p className="bb-map-hint">Al buscar o seleccionar un punto, la dirección o las coordenadas se envían a Geoapify. Verifica los datos y guarda los cambios.</p>}
    </div>
  );
}
