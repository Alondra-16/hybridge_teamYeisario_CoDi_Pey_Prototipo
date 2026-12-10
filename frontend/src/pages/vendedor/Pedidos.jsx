import { useState } from "react";
import {
  ArrowLeft,
  Clock,
  Package,
  User,
  CheckCircle,
  ClipboardList,
} from "lucide-react";

import "./Pedidos.css";
import EscanerQR, { pickupCode } from "./EscanerQR";
import { ScanLine } from "lucide-react";

const demoOrders = [
  {
    id: "001",
    name: "Carlos Martínez",
    product: "Caja sorpresa de panadería",
    units: 2,
    total: 120,
    time: "19:30",
    status: "Pendiente",
  },
  {
    id: "002",
    name: "Ana García",
    product: "Paquete de comida",
    units: 1,
    total: 80,
    time: "20:00",
    status: "Listo",
  },
];

export default function Pedidos({ onBack }) {
  const [filter, setFilter] = useState("Todos");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [orderToConfirm, setOrderToConfirm] = useState(null);
  const [deliveredOrder, setDeliveredOrder] = useState(null);

  const [orders, setOrders] = useState(() => {
    const saved = localStorage.getItem("biteback_demo_orders");
    return saved ? JSON.parse(saved) : demoOrders;
  });

  const changeStatus = (id, status) => {
    const updated = orders.map((order) =>
      order.id === id ? { ...order, status } : order,
    );

    try {
      localStorage.setItem("biteback_demo_orders", JSON.stringify(updated));

      setOrders(updated);
      return true;
    } catch {
      alert("No se pudieron guardar los cambios");
      return false;
    }
  };

  const confirmDelivery = () => {
    if (!orderToConfirm) return;

    const saved = changeStatus(orderToConfirm.id, "Entregado");

    if (saved) {
      setDeliveredOrder(orderToConfirm);
      setOrderToConfirm(null);
    }
  };
  const verifyPickup = (code) => {
    if (!code.startsWith("BITEBACK-RECOGIDA:")) return "Código desconocido. Utiliza un QR de recogida de Bite Back.";
    const order = orders.find(o => pickupCode(o.id) === code);
    if (!order) return "No se encontró el pedido.";
    if (typeof scannerOpen === "string" && order.id !== scannerOpen) return "El código corresponde a otro pedido.";
    if (order.status === "Entregado") return "Este pedido ya fue entregado.";
    if (order.status !== "Listo") return "El pedido todavía no está listo.";
    setScannerOpen(false);
    setOrderToConfirm(order);
    return null;
  };
  const filteredOrders = orders.filter(
    (order) => filter === "Todos" || order.status === filter,
  );

  return (
    <div className="pd-container">
      <header className="pd-header">
        <button type="button" onClick={onBack}>
          <ArrowLeft size={22} />
        </button>
        <h2>Pedidos y recogidas</h2>
      </header>

      <p className="pd-demo">Pedidos de demostración</p>
      <button type="button" className="pd-action bb-qr-trigger" onClick={() => setScannerOpen(true)}><ScanLine size={20} /> Escanear QR de recogida</button>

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

      {filteredOrders.length === 0 && (
        <div className="pd-empty">
          <ClipboardList size={45} />
          <h3>No hay pedidos</h3>
          <p>No tienes pedidos en esta categoría.</p>
        </div>
      )}

      {filteredOrders.map((order) => (
        <article className="pd-card" key={order.id}>
          <div className="pd-card-header">
            <strong>Pedido #{order.id}</strong>

            <span className={`pd-status ${order.status.toLowerCase()}`}>
              {order.status}
            </span>
          </div>

          <p>
            <User size={17} />
            {order.name}
          </p>

          <h3>{order.product}</h3>

          <p>
            <Package size={17} />
            {order.units} unidades
          </p>

          <p>
            <Clock size={17} />
            Recogida: {order.time}
          </p>

          <div className="pd-total">
            <span>Total del pedido</span>
            <strong>${order.total.toFixed(2)}</strong>
          </div>

          {order.status === "Pendiente" && (
            <button
              className="pd-action"
              onClick={() => changeStatus(order.id, "Listo")}
            >
              Marcar como listo
            </button>
          )}

          {order.status === "Listo" && (
            <button
              className="pd-action"
              onClick={() => setScannerOpen(order.id)}
            >
              Verificar recogida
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

      {scannerOpen && <EscanerQR orders={orders} onVerify={verifyPickup} onClose={() => setScannerOpen(false)} />}

      {orderToConfirm && (
        <div
          className="pd-modal-overlay"
          onClick={() => setOrderToConfirm(null)}
        >
          <div
            className="pd-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pd-confirm-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="pd-close-modal"
              aria-label="Cerrar"
              onClick={() => setOrderToConfirm(null)}
            >
              ×
            </button>

            <div className="pd-modal-icon">
              <CheckCircle size={36} />
            </div>

            <h3 id="pd-confirm-title">¿Confirmar entrega?</h3>

            <p>Asegúrate de que el comprador haya recibido su paquete.</p>

            <div className="pd-order-detail">
              <div className="pd-detail-row">
                <span>Pedido</span>
                <strong>#{orderToConfirm.id}</strong>
              </div>

              <div className="pd-detail-row">
                <span>Comprador</span>
                <strong>{orderToConfirm.name}</strong>
              </div>

              <hr />

              <h4>{orderToConfirm.product}</h4>

              <div className="pd-detail-row">
                <span>{orderToConfirm.units} unidades</span>
                <strong className="pd-modal-price">
                  ${orderToConfirm.total.toFixed(2)}
                </strong>
              </div>
            </div>

            <div className="pd-modal-actions">
              <button
                type="button"
                className="pd-confirm-btn"
                onClick={confirmDelivery}
              >
                <CheckCircle size={19} />
                Confirmar entrega
              </button>

              <button
                type="button"
                className="pd-cancel-btn"
                onClick={() => setOrderToConfirm(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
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
