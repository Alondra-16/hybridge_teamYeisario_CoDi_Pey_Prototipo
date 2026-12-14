import { Menu, SlidersHorizontal } from 'lucide-react'
import ThemeSwitch from './ThemeSwitch'
import './Header.css'
import { useNavigate, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

function Header({ title }) {
  const navigate = useNavigate()
  const location = useLocation()
  return (
    <header className="app-header">

        <button
          type="button"
          className="icon-button"
          aria-label="Volver"
          onClick={() => navigate(-1)}
        >
      <ArrowLeft size={20} />
    </button>

      <h1>{title}</h1>

      <div className="bb-header-actions">

        <ThemeSwitch />

        <button type="button" className="icon-button" aria-label="Ajustes generales" onClick={() => navigate("/ajustes", { state: { from: location.pathname } })}>
          <SlidersHorizontal size={22} />
        </button>

      </div>

    </header>
  )
}

export default Header