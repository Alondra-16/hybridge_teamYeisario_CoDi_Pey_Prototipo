import { ShoppingBasket, Store, Plus } from 'lucide-react'
import './TarjetaProducto.css'

function TarjetaProducto({ producto, onAgregar }) {
  return (
    <article className="producto-card">

      <div className="producto-imagen">
        {producto.imagen_url ? (
          <img src={producto.imagen_url} alt={producto.nombre} />
        ) : (
          <ShoppingBasket size={48} strokeWidth={1.2} />
        )}

        <span className="producto-descuento">
          -{producto.descuento_pct}%
        </span>
      </div>

      <div className="producto-info">

        <span className="producto-categoria">
          {producto.categoria}
        </span>

        <h3>{producto.nombre}</h3>

        <div className="producto-comercio">
          <Store size={14} />
          {producto.establecimiento}
        </div>

        <p className="producto-descripcion">
          {producto.descripcion}
        </p>

        <div className="producto-footer">
          <div className="producto-precios">
            <span className="precio-actual">
              ${Number(producto.precio_actual).toFixed(2)}
            </span>

            <span className="precio-original">
              ${Number(producto.precio_original).toFixed(2)}
            </span>
          </div>

          <button
            className="producto-agregar"
            onClick={() => onAgregar(producto)}
            aria-label={`Agregar ${producto.nombre}`}
          >
            <Plus size={22} />
          </button>
        </div>

        <span className="producto-stock">
          {producto.stock} disponibles
        </span>

      </div>
    </article>
  )
}

export default TarjetaProducto