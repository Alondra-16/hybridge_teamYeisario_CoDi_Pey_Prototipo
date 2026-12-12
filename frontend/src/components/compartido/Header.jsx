import { Menu, SlidersHorizontal } from 'lucide-react'
import ThemeSwitch from './ThemeSwitch'
import './Header.css'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

function Header({ title }) {
  const navigate = useNavigate()
  return (
    <header className="app-header">

      <button className="icon-button" aria-label="Abrir menú">
        <button
          type="button"
          className="icon-button"
          aria-label="Volver"
          onClick={() => navigate(-1)}
        >
      <ArrowLeft size={20} />
    </button>
      </button>

      <h1>{title}</h1>

      <div className="bb-header-actions">

        <ThemeSwitch />

        <button className="icon-button" aria-label="Ajustes">
          <SlidersHorizontal size={22} />
        </button>

      </div>

    </header>
  )
}

export default Header