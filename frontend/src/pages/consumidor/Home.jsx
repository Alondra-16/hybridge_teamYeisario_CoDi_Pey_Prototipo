import { useNavigate } from 'react-router-dom'
import ThemeSwitch from '../../components/compartido/ThemeSwitch'
import Logo from '../../components/compartido/Logo'

import {
  ShoppingBasket,
  ShoppingBag,
  Store,
  ChevronRight,
  Menu,
  Settings
} from 'lucide-react'

import './Home.css'

function Home({ role, setRole }) {
  const navigate = useNavigate()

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
            aria-label="Ajustes"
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