import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ShoppingBag,
  ShoppingBasket,
  Plus,
  Minus,
  Trash2,
  Leaf
} from 'lucide-react'

import Header from '../../components/compartido/Header'
import { useCarrito } from '../../context/CarritoContext'
import './Carrito.css'

function Carrito() {
  const navigate = useNavigate()

  const {
    carrito,
    agregarProducto,
    disminuirCantidad,
    eliminarProducto,
    totalCantidad,
    totalPrecio,
    totalAhorro
  } = useCarrito()

  return (
    <>
      <Header title="Mi carrito" />

      <section className="carrito-content">

        <button
          className="carrito-regresar"
          onClick={() => navigate('/explorar')}
        >
          <ArrowLeft size={18} />
          Seguir explorando
        </button>

        <h2>Tu carrito</h2>
        <p className="carrito-subtitulo">
          {totalCantidad} productos por rescatar
        </p>

        {carrito.length === 0 ? (
          <div className="carrito-vacio">
            <ShoppingBag size={65} strokeWidth={1.2} />
            <h3>Tu carrito está vacío</h3>
            <p>Encuentra alimentos deliciosos para rescatar.</p>

            <button
              className="carrito-pagar"
              onClick={() => navigate('/explorar')}
            >
              Explorar productos
            </button>
          </div>
        ) : (
          <>
            <div className="carrito-lista">
              {carrito.map(item => (
                <article className="carrito-item" key={item.id}>

                  <div className="carrito-imagen">
                    {item.imagen_url ? (
                      <img src={item.imagen_url} alt={item.nombre} />
                    ) : (
                      <ShoppingBasket size={28} />
                    )}
                  </div>

                  <div className="carrito-item-info">
                    <h3>{item.nombre}</h3>
                    <p>{item.establecimiento}</p>

                    <strong>
                      ${(item.precio_actual * item.cantidad).toFixed(2)}
                    </strong>

                    <div className="carrito-controles">

                      <button
                        onClick={() => disminuirCantidad(item.id)}
                        aria-label="Disminuir cantidad"
                      >
                        <Minus size={15} />
                      </button>

                      <span>{item.cantidad}</span>

                      <button
                        onClick={() => agregarProducto(item)}
                        disabled={item.cantidad >= item.stock}
                        aria-label="Aumentar cantidad"
                      >
                        <Plus size={15} />
                      </button>

                    </div>
                  </div>

                  <button
                    className="carrito-eliminar"
                    onClick={() => eliminarProducto(item.id)}
                    aria-label="Eliminar producto"
                  >
                    <Trash2 size={18} />
                  </button>

                </article>
              ))}
            </div>

            <div className="carrito-ahorro">
              <Leaf size={24} />

              <div>
                <strong>¡Estás haciendo la diferencia!</strong>
                <p>
                  Ahorras ${totalAhorro.toFixed(2)} y ayudas
                  a reducir el desperdicio.
                </p>
              </div>
            </div>

            <div className="carrito-resumen">
              <h3>Resumen de compra</h3>

              <div className="carrito-fila">
                <span>Precio original</span>
                <span>
                  ${(totalPrecio + totalAhorro).toFixed(2)}
                </span>
              </div>

              <div className="carrito-fila ahorro">
                <span>Tu ahorro</span>
                <span>-${totalAhorro.toFixed(2)}</span>
              </div>

              <div className="carrito-total">
                <span>Total estimado</span>
                <strong>${totalPrecio.toFixed(2)}</strong>
              </div>

              <button
                className="carrito-pagar"
                onClick={() =>
                  alert('El checkout se conectará en el siguiente paso.')
                }
              >
                Continuar al pago
              </button>
            </div>
          </>
        )}
      </section>
    </>
  )
}

export default Carrito