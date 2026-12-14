import { ShoppingCart, Store } from 'lucide-react'
import './SelectorRol.css'

function RoleSelector({ role, setRole }) {
  return (
    <div className="role-selector">

      <button
        className={role === 'comprador' ? 'active' : ''}
        onClick={() => setRole('comprador')}
      >
        <ShoppingCart size={18} />
        Comprador
      </button>

      <button
        className={role === 'vendedor' ? 'active' : ''}
        onClick={() => setRole('vendedor')}
      >
        <Store size={18} />
        Vendedor
      </button>

    </div>
  )
}

export default RoleSelector