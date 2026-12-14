import { useState, useEffect } from 'react'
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
  Settings,
  Ticket
} from 'lucide-react'

import './Home.css'

function Home({ role, setRole }) {
  const navigate = useNavigate()
  const { sesionDe } = useAuth()
  const token = sesionDe('comprador')?.token
  const autenticado = Boolean(token)
  const [pedidosListos, setPedidosListos] = useState([])

  useEffect(() => {
    if (!autenticado || !token) {
      setPedidosListos([])
      return
    }

    let activo = true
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
      <header className="header">

        <button className="icon-button" aria-label="Menú">
          <Menu size={20} />
        </button>

        <strong>Inicio</strong>

        <div className="bb-header-actions">

          <ThemeSwitch />

          <button
            type="button"
            className="icon-button"
            aria-label="Ajustes generales"
            onClick={() => navigate("/ajustes", { state: { from: "/" } })}
          >
            <Settings size={20} />
          </button>

        </div>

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

      </main>
    </>
  )
}

export default Home