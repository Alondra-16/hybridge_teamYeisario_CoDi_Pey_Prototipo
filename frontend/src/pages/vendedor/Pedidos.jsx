import { useState, useEffect, useCallback } from "react";
import {
  ArrowLeft,
  Clock,
  Package,
  User,
  CheckCircle,
  ClipboardList,
  RefreshCw,
  ScanLine,
} from "lucide-react";

import "./Pedidos.css";
import EscanerQR from "./EscanerQR";
import { useAuth } from "../../context/AuthContext";
import {
  obtenerPedidosEstablecimiento,
  validarCodigoRecoleccion,
} from "../../services/pedidos";

const API_URL = "http://127.0.0.1:8001/api";

function mapearEstado(estadoApi) {
  switch (estadoApi) {
    case "pagado":
      return "Listo";
    case "recogido":
      return "Entregado";
    case "cancelado":
      return "Cancelado";
    default:
      return "Pendiente";
  }
}

export default function Pedidos({ onBack }) {
  const { token } = useAuth();
  const [filter, setFilter] = useState("Todos");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [deliveredOrder, setDeliveredOrder] = useState(null);
  const [establecimientoId, setEstablecimientoId] = useState(null);
  const [orders, setOrders] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargarPedidosReales = useCallback(async () => {
    if (!token) {
      setCargando(false);
      setError("Inicia sesión como comerciante para ver tus pedidos.");
      return;
    }

    setCargando(true);
    setError("");

    try {
      const respEst = await fetch(`${API_URL}/establecimientos/mios`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const dataEst = await respEst.json();
      const listaEst = Array.isArray(dataEst)
        ? dataEst
        : dataEst.establecimientos || [];

      if (listaEst.length === 0) {
        setOrders([]);
        setCargando(false);
        return;
      }

      const estId = listaEst[0].id;
      setEstablecimientoId(estId);

      const dataPedidos = await obtenerPedidosEstablecimiento(estId, token);
      const lista = Array.isArray(dataPedidos)
        ? dataPedidos
        : dataPedidos.pedidos || [];

      const formateados = lista.map((p) => {
        const items = p.items || [];
        const resumenProductos =
          items.length > 0
            ? items.map((i) => `${i.nombre || "Producto"} (x${i.cantidad})`).join(", ")
            : `Pedido #${p.id}`;
        const totalUnidades = items.reduce(
          (acc, i) => acc + Number(i.cantidad || 1),
          0
        );
        const fecha = p.creado_en ? new Date(p.creado_en) : null;
        const horaTexto =
          fecha && !Number.isNaN(fecha.getTime())
            ? fecha.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "Hoy";

        return {
          id: String(p.id),
          name: p.comprador_nombre || p.comprador || "Cliente BiteBack",
          product: resumenProductos,
          units: totalUnidades || 1,
          total: Number(p.total || 0),
          time: horaTexto,
          status: mapearEstado(p.estado),
          estadoApi: p.estado,
        };
      });

      setOrders(formateados);
    } catch (err) {
      setError(err.message || "No se pudieron cargar los pedidos.");
    } finally {
      setCargando(false);
    }
  }, [token]);

  useEffect(() => {
    cargarPedidosReales();
  }, [cargarPedidosReales]);

  const verifyPickup = async (rawCode) => {
    const limpio = rawCode
      .replace(/^BITEBACK-RECOGIDA:/i, "")
      .trim()
      .toUpperCase();

    if (!limpio) {
      return "Introduce el código de recolección de 6 caracteres.";
    }

    if (!establecimientoId || !token) {
      return "No se encontró el establecimiento activo.";
    }

    try {
      const resp = await validarCodigoRecoleccion(
        establecimientoId,
        limpio,
        token
      );
      const pedidoId = String(resp.pedido_id || "");
      const pedidoEntregado = orders.find((o) => o.id === pedidoId) || {
        id: pedidoId || limpio,
        name: "Cliente BiteBack",
        product: "Pedido rescatado",
        units: 1,
        total: 0,
      };

      setScannerOpen(false);
      setDeliveredOrder(pedidoEntregado);
      await cargarPedidosReales();
      return null;
    } catch (err) {
      return err.message || "Código inválido o pedido no pagado.";
    }
  };

  const filteredOrders = orders.filter(
    (order) => filter === "Todos" || order.status === filter
  );

  return (
    <div className="pd-container">
      <header className="pd-header">
        <button type="button" onClick={onBack}>
          <ArrowLeft size={22} />
        </button>
        <h2>Pedidos y recogidas</h2>
        <button
          type="button"
          onClick={cargarPedidosReales}
          aria-label="Actualizar pedidos"
          style={{ marginLeft: "auto" }}
        >
          <RefreshCw size={19} />
        </button>
      </header>

      <button
        type="button"
        className="pd-action bb-qr-trigger"
        onClick={() => setScannerOpen(true)}
      >
        <ScanLine size={20} /> Validar código de recogida
      </button>

      <div className="pd-summary">
        {["Pendiente", "Listo", "Entregado"].map((status) => (
          <div className="pd-summary-card" key={status}>
            <strong>
              {orders.filter((order) => order.status === status).length}
            </strong>
            <span>{status}s</span>
          </div>
        ))}
      </div>

      <div className="pd-filters">
        {["Todos", "Pendiente", "Listo", "Entregado"].map((item) => (
          <button
            type="button"
            key={item}
            className={filter === item ? "pd-selected" : ""}
            onClick={() => setFilter(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {cargando && <p style={{ textAlign: "center", padding: "1rem" }}>Cargando pedidos...</p>}

      {error && (
        <p style={{ color: "#dc2626", textAlign: "center", padding: "0.75rem" }}>
          {error}
        </p>
      )}

      {!cargando && !error && filteredOrders.length === 0 && (
        <div className="pd-empty">
          <ClipboardList size={45} />
          <h3>No hay pedidos</h3>
          <p>Aún no tienes pedidos en esta categoría.</p>
        </div>
      )}

      {filteredOrders.map((order) => (
        <article className="pd-card" key={order.id}>
          <div className="pd-card-header">
            <strong>Pedido #{order.id}</strong>

            <span className={`pd-status ${order.status.toLowerCase()}`}>
              {order.status === "Listo" ? "Pagado · Listo" : order.status}
            </span>
          </div>

          <p>
            <User size={17} />
            {order.name}
          </p>

          <h3>{order.product}</h3>

          <p>
            <Package size={17} />
            {order.units} {order.units === 1 ? "unidad" : "unidades"}
          </p>

          <p>
            <Clock size={17} />
            Hora: {order.time}
          </p>

          <div className="pd-total">
            <span>Total del pedido</span>
            <strong>${order.total.toFixed(2)}</strong>
          </div>

          {order.status === "Listo" && (
            <button
              className="pd-action"
              onClick={() => setScannerOpen(order.id)}
            >
              Verificar código de recogida
            </button>
          )}

          {order.status === "Entregado" && (
            <div className="pd-completed">
              <CheckCircle size={19} />
              Entrega completada
            </div>
          )}
        </article>
      ))}

      {scannerOpen && (
        <EscanerQR
          orders={orders}
          onVerify={verifyPickup}
          onClose={() => setScannerOpen(false)}
        />
      )}

      {deliveredOrder && (
        <div className="pd-modal-overlay">
          <div className="pd-modal pd-success-modal">
            <div className="pd-success-icon">
              <CheckCircle size={48} />
            </div>

            <h3>¡Entrega exitosa!</h3>

            <p>
              El pedido #{deliveredOrder.id} se ha marcado como entregado
              correctamente.
            </p>

            <div className="pd-eco-message">
              <span>🌱</span>
              <p>
                ¡Gracias por contribuir a reducir el desperdicio de alimentos!
              </p>
            </div>

            <button
              type="button"
              className="pd-action"
              onClick={() => setDeliveredOrder(null)}
            >
              Continuar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}