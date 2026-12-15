import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import ThemeSwitch from '../../components/compartido/ThemeSwitch'
import Logo from '../../components/compartido/Logo'
import { useAuth } from '../../context/AuthContext'
import { misPedidos } from '../../services/pedidos'

import {
  ShoppingBasket,
  ShoppingBag,
  Store,
  ChevronRight,
  Menu,
  Ticket
} from 'lucide-react'

import AjustesGenerales from "../compartido/AjustesGenerales";
import BienvenidaPerfil from "../compartido/BienvenidaPerfil";
import '../vendedor/PanelAjustesVendedor.css'
import './Home.css'

function Home({ role, setRole }) {
  const navigate = useNavigate()
  const { sesionDe } = useAuth()
  const token = sesionDe('comprador')?.token
  const autenticado = Boolean(token)
  const [pedidosListos, setPedidosListos] = useState([])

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

  useEffect(() => {
    if (!autenticado || !token) {
      setPedidosListos([])
      return
    }

    let activo = true
    setPedidosListos([])
    const cargar = () => misPedidos(token)
      .then((lista) => {
        if (!activo || !Array.isArray(lista)) return
        setPedidosListos(lista.filter((p) => p.estado === 'pagado'))
      })
      .catch(() => { if (activo) setPedidosListos([]) })

    cargar()
    const timer = setInterval(cargar, 10000)

    return () => {
      activo = false
      clearInterval(timer)
    }
  }, [autenticado, token])

  return (
    <>
      <div className="bb-vendor-home-layer" ref={homeRef}>
      <header className="header">
        <button
          type="button"
          className="icon-button"
          aria-label="Ajustes generales"
          aria-haspopup="dialog"
          aria-expanded={drawerVisible}
          onClick={() => openDrawer()}
        >
          <Menu size={20} />
        </button>
        <strong>Inicio</strong>
        <ThemeSwitch />
      </header>

      <main className="home-content buyer-home">

        <section className="brand">

          <Logo />

          <p>Buena comida. Nuevas oportunidades.</p>

        </section>

        <div className="mode-switch">

          <button
            type="button"
            className="selected"
            aria-pressed={role === 'comprador'}
          >
            <ShoppingBag size={17} />
            Comprador
          </button>

          <button
            type="button"
            onClick={() => setRole('vendedor')}
          >
            <Store size={17} />
            Vendedor
          </button>

        </div>

        {pedidosListos.length > 0 && (
          <section className="business" style={{ marginBottom: '1rem' }}>
            <h2>Listos para recoger</h2>

            <div className="menu-list">
              {pedidosListos.map((pedido) => (
                <div
                  key={pedido.id}
                  className="menu-row"
                  style={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    border: '1px dashed #16a34a',
                    background: 'rgba(22, 163, 74, 0.1)',
                    cursor: 'default'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span className="menu-icon">
                      <Ticket size={18} color="#16a34a" />
                    </span>
                    <div style={{ textAlign: 'left' }}>
                      <strong style={{ display: 'block', fontSize: '0.95rem' }}>
                        Pedido #{pedido.id}
                      </strong>
                      <small style={{ display: 'block', opacity: 0.8 }}>
                        {pedido.establecimiento || pedido.establecimiento_nombre || 'Muestra este QR o código'}
                      </small>
                      <strong
                        style={{
                          fontSize: '1.15rem',
                          letterSpacing: '0.15em',
                          color: '#16a34a'
                        }}
                      >
                        {pedido.codigo_recoleccion}
                      </strong>
                    </div>
                  </div>

                  {pedido.codigo_recoleccion && (
                    <div style={{ background: '#ffffff', padding: '6px', borderRadius: '8px', flexShrink: 0 }}>
                      <QRCodeSVG
                        value={`BITEBACK-RECOGIDA:${pedido.codigo_recoleccion}`}
                        size={76}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <button
          className="add-card"
          onClick={() => navigate('/explorar')}
        >
          <span className="plus-circle">
            <ShoppingBasket size={22} />
          </span>

          <strong>Explorar productos</strong>

          <small>
            Rescata alimentos a precios increíbles.
          </small>
        </button>

        <section className="business">

          <h2>Tu experiencia</h2>

          <div className="menu-list">

            <button
              className="menu-row"
              onClick={() => navigate('/carrito')}
            >
              <span className="menu-icon">
                <ShoppingBag size={18} />
              </span>

              <span>Mi carrito</span>

              <ChevronRight
                size={17}
                className="chevron"
              />
            </button>

          </div>

        </section>

        <BienvenidaPerfil rol="comprador" onOpen={() => openDrawer("perfil")} />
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
  )
}

export default Home
