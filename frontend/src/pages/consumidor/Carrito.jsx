import { QRCodeSVG } from "qrcode.react"
import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../context/AuthContext'
import { crearPedido, misPedidos, cancelarPedido } from '../../services/pedidos'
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
  const { sesionDe } = useAuth()
  const sesion = sesionDe('comprador')
  const usuario = sesion?.usuario
  const token = sesion?.token
  const [pedidos, setPedidos] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const comprador = Boolean(usuario?.rol === 'comprador' && token)
  const otraCuenta = false
  useEffect(() => {
    let active = true
    setPedidos([])
    if (!comprador) return
    const cargar = () => misPedidos(token).then(rows => {
      if (active) setPedidos(rows)
    }).catch(e => { if (active) setError(e.message) })
    cargar()
    const timer = setInterval(cargar, 10000)
    return () => { active = false; clearInterval(timer) }
  }, [token, comprador])

  const {
    carrito,
    agregarProducto,
    disminuirCantidad,
    eliminarProducto,
    totalCantidad,
    totalPrecio,
    totalAhorro,
    vaciarCarrito
  } = useCarrito()

  async function reservar() {
    if (!comprador) {
      navigate('/login', { state: { rol: 'comprador', desde: '/carrito' } });
      return
    }
    if (lock.current || !carrito.length) return
    lock.current = true; setBusy(true); setError('')
    try {
      const pedido = await crearPedido(token, carrito.map(item => ({producto_id: item.id, cantidad: item.cantidad})))
      vaciarCarrito()
      setPedidos(old => [{...pedido, id: pedido.pedido_id}, ...old])
    } catch (e) { setError(e.message) }
    finally { lock.current = false; setBusy(false) }
  }

  async function cancelar(id) {
    if (lock.current) return
    lock.current = true; setBusy(true); setError('')
    try {
      await cancelarPedido(token, id)
      setPedidos(old => old.map(p => p.id === id ? {...p, estado: 'cancelado'} : p))
    } catch (e) { setError(e.message) }
    finally { lock.current = false; setBusy(false) }
  }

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
                        disabled={busy}
                        onClick={() => disminuirCantidad(item.id)}
                        aria-label="Disminuir cantidad"
                      >
                        <Minus size={15} />
                      </button>

                      <span>{item.cantidad}</span>

                      <button
                        onClick={() => agregarProducto(item)}
                        disabled={busy || item.cantidad >= item.stock}
                        aria-label="Aumentar cantidad"
                      >
                        <Plus size={15} />
                      </button>

                    </div>
                  </div>

                  <button
                    className="carrito-eliminar"
                    disabled={busy}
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
              {otraCuenta && <p role="status">Tu sesión actual es de vendedor. Para reservar necesitas una cuenta de comprador. Tu carrito se conservará.</p>}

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
                onClick={reservar} disabled={busy}
              >
                {busy ? "Procesando…" : otraCuenta ? "Cambiar a cuenta de comprador" : !comprador ? "Iniciar sesión para reservar" : "Reservar pedido"}
              </button>
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {comprador && <div className="carrito-resumen">
          <h3>Mis pedidos</h3>
          <p>CoDi está temporalmente deshabilitado durante la integración. Puedes reservar o cancelar; no se realizará ningún cobro. El QR de recogida aparece únicamente en pedidos pagados.</p>
          {pedidos.map(p => <article key={p.id} className="carrito-resumen">
            <strong>Pedido #{p.id} · ${Number(p.total).toFixed(2)}</strong>
            <p>{({pendiente_pago:"Pendiente de pago", pagado:"Pagado", recogido:"Entregado", cancelado:"Cancelado", expirado:"Expirado"})[p.estado]}</p>
            {p.estado === 'pendiente_pago' && <>
              <p>Reserva hasta {new Date(p.expira_en).toLocaleString()}</p>
              <button disabled={busy} onClick={() => cancelar(p.id)}>Cancelar reserva</button>
            </>}
            {p.estado === 'pagado' && p.codigo_recoleccion && <div><p>Código de recogida: <strong>{p.codigo_recoleccion}</strong></p><div style={{background: '#fff', padding: 12, display: 'inline-block', borderRadius: 8}}><QRCodeSVG value={`BITEBACK-RECOGIDA:${p.codigo_recoleccion}`} size={160} /></div><p>Muestra este QR al recibir tu pedido.</p></div>}
          </article>)}
        </div>}
      </section>
    </>
  )
}

export default Carrito