import { useEffect, useState, useRef } from "react";
import { ArrowLeft, ClipboardList, User, Package, CheckCircle, ScanLine } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { listarEstablecimientos } from "../../services/establecimientos";
import { pedidosRecibidos, validarCodigo } from "../../services/pedidos";
import "./Pedidos.css";
import EscanerQR from "./EscanerQR";

const estados = { pendiente_pago: "Pendiente", pagado: "Listo", recogido: "Entregado", cancelado: "Cancelado", expirado: "Expirado" };

export default function Pedidos({ onBack }) {
  const { token } = useAuth();
  const [local, setLocal] = useState(null);
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState("Todos");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState("");
  const [scanner, setScanner] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [busy, setBusy] = useState(false);
  const [delivered, setDelivered] = useState(null);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    let timer;
    async function iniciar() {
      try {
        const locales = await listarEstablecimientos(token);
        if (!active) return;
        const est = locales[0];
        setLocal(est || null);
        if (!est) return;
        async function cargar() {
          try {
            const rows = await pedidosRecibidos(token, est.id);
            if (active) setOrders(rows);
          } catch (e) { if (active) setError(e.message); }
        }
        await cargar();
        if (active) timer = setInterval(cargar, 10000);
      } catch (e) { if (active) setError(e.message); }
      finally { if (active) setLoading(false); }
    }
    iniciar();
    return () => { active = false; clearInterval(timer); };
  }, [token]);

  function preparar(codigo) {
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(codigo)) return "Introduce el código válido de seis caracteres.";
    setCode(codigo); setScanner(false); setConfirmar(true); setError("");
    return null;
  }

  async function entregar() {
    if (!local || lock.current) return;
    const codigo = code.trim().toUpperCase();
    if (!/^[A-Z2-9]{6}$/.test(codigo)) { setError("Introduce el código de seis caracteres del comprador."); return; }

    lock.current = true; setBusy(true); setError("");
    try {
      const result = await validarCodigo(token, local.id, codigo);
      setConfirmar(false);
      setDelivered(result.pedido_id);
      setCode("");
      setOrders(old => old.map(p => p.id === result.pedido_id ? {...p, estado:"recogido"} : p));
    } catch (e) { setError(e.message); setConfirmar(false); }
    finally { lock.current = false; setBusy(false); }
  }

  return <div className="pd-container">
    <header className="pd-header"><button type="button" onClick={onBack} aria-label="Volver"><ArrowLeft size={22}/></button><h2>Pedidos y recogidas</h2></header>
    <p>{local?.nombre || "Mi establecimiento"}</p>
    {loading && <p role="status">Consultando pedidos…</p>}
    {!loading && !local && !error && <p>Configura primero tu establecimiento.</p>}
    {error && <p role="alert">{error}</p>}
    {local && <form className="pd-card" onSubmit={e => { e.preventDefault(); const msg = preparar(code.trim().toUpperCase()); if (msg) setError(msg); }}>
      <h3><ScanLine size={20}/> Validar recogida</h3>
      <button type="button" className="pd-action bb-qr-trigger" disabled={busy} onClick={() => setScanner(true)}>Escanear QR de recogida</button>
      <label>Código del comprador <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={6} required autoComplete="off" placeholder="ABC234"/></label>
      <button className="pd-action" disabled={busy} type="submit">{busy ? "Validando…" : "Revisar entrega"}</button>
    </form>}
    <div className="pd-summary">{["Pendiente","Listo","Entregado"].map(s => <div className="pd-summary-card" key={s}><strong>{orders.filter(p => estados[p.estado] === s).length}</strong><span>{s}</span></div>)}</div>
    <div className="pd-filters">{["Todos","Pendiente","Listo","Entregado","Cancelado","Expirado"].map(s => <button type="button" key={s} className={filter===s?"pd-selected":""} onClick={()=>setFilter(s)}>{s}</button>)}</div>
    {!loading && !orders.some(p=>filter==="Todos" || estados[p.estado]===filter) && <div className="pd-empty"><ClipboardList size={45}/><h3>No hay pedidos</h3></div>}
    {orders.filter(p=>filter==="Todos" || estados[p.estado]===filter).map(p=><article className="pd-card" key={p.id}>
      <div className="pd-card-header"><strong>Pedido #{p.id}</strong><span className={`pd-status ${estados[p.estado]?.toLowerCase()}`}>{estados[p.estado]}</span></div>
      <p><User size={17}/> {p.comprador_nombre || `Comprador #${p.comprador_id}`}</p>
      {(Array.isArray(p.items)?p.items:[]).map((item,i)=><p key={i}><Package size={17}/> {item.nombre} · {item.cantidad} unidades</p>)}
      <div className="pd-total"><span>Total</span><strong>${Number(p.total).toFixed(2)}</strong></div>
      {p.estado==="pagado" && <p>Pagado. Solicita el código al entregar.</p>}
      {p.estado==="recogido" && <div className="pd-completed"><CheckCircle size={19}/> Entrega completada</div>}
    </article>)}
    {scanner && <EscanerQR onVerify={preparar} onClose={() => setScanner(false)} />}
    {confirmar && <div className="pd-modal-overlay"><div className="pd-modal" role="dialog" aria-modal="true" aria-labelledby="pd-confirm-real"><h3 id="pd-confirm-real">¿Confirmar entrega?</h3><p>Confirma que el comprador recibió su paquete. El servidor comprobará el código y el pago.</p><p>Código: <strong>{code}</strong></p><div className="pd-modal-actions"><button type="button" className="pd-confirm-btn" disabled={busy} onClick={entregar}>{busy ? "Validando…" : "Confirmar entrega"}</button><button type="button" className="pd-cancel-btn" disabled={busy} onClick={() => setConfirmar(false)}>Cancelar</button></div></div></div>}
    {delivered!==null && <div className="pd-modal-overlay"><div className="pd-modal pd-success-modal" role="dialog" aria-modal="true"><CheckCircle size={48}/><h3>¡Entrega exitosa!</h3><p>Pedido #{delivered} entregado.</p><button className="pd-action" onClick={()=>setDelivered(null)}>Continuar</button></div></div>}
  </div>;
}
