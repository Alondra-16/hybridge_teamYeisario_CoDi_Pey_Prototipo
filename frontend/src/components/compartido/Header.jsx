import { Menu, SlidersHorizontal } from 'lucide-react'
import './Header.css'
function Header({ title }) {
  return (
    <header className="app-header">

      <button className="icon-button" aria-label="Abrir menú">
        <Menu size={22} />
      </button>

      <h1>{title}</h1>

      <button className="icon-button" aria-label="Ajustes">
        <SlidersHorizontal size={22} />
      </button>

    </header>
  )
}

export default Header