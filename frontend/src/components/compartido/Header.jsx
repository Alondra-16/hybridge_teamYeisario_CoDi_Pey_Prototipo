import { Menu, SlidersHorizontal } from 'lucide-react'
import ThemeSwitch from './ThemeSwitch'
import './Header.css'

function Header({ title }) {
  return (
    <header className="app-header">

      <button className="icon-button" aria-label="Abrir menú">
        <Menu size={22} />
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