import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ShoppingBag,
  ShoppingBasket,
  Plus,
  Minus,
  Trash2,
  Leaf,
  QrCode,
  CheckCircle2,
  Loader2
} from 'lucide-react'

import Header from '../../components/compartido/Header'
import { useCarrito } from '../../context/CarritoContext'
import { useAuth } from '../../context/AuthContext'
import { crearPedido } from '../../services/pedidos'
import { generarCobroCodiQR, consultarEstadoPedido } from '../../services/pagos'
import './Carrito.css'
import { QRCodeSVG } from 'qrcode.react'

function Carrito() {
  const navigate = useNavigate()
  const { token, autenticado } = useAuth()

  const {
    carrito,
    agregarProducto,
    disminuirCantidad,
    eliminarProducto,
    vaciarCarrito,
    totalCantidad,
    totalPrecio,
    totalAhorro
  } = useCarrito()

  const [procesando, setProcesando] = useState(false)
  const [errorPago, setErrorPago] = useState('')
  const [cobroActivo, setCobroActivo] = useState(null)
  const [pagoConfirmado, setPagoConfirmado] = useState(null)

  useEffect(() => {
    if (!cobroActivo || pagoConfirmado || !token) return

    const intervalo = setInterval(async () => {
      try {
        const pedido = await consultarEstadoPedido(cobroActivo.pedidoId, token)
        if (pedido.estado === 'pagado' || pedido.estado === 'recogido') {
          setPagoConfirmado({
            pedidoId: cobroActivo.pedidoId,
            codigoRecoleccion: pedido.codigo_recoleccion,
            total: pedido.total ?? cobroActivo.monto
          })
          vaciarCarrito()
        } else if (pedido.estado === 'cancelado' || pedido.estado === 'expirado') {
          setErrorPago('El pedido fue cancelado o el tiempo de pago expiró.')
          setCobroActivo(null)
        }
      } catch (err) {
        console.error('Error consultando estado del pago:', err)
      }
    }, 3000)

    return () => clearInterval(intervalo)
  }, [cobroActivo, pagoConfirmado, token, vaciarCarrito])

  async function manejarContinuarAlPago() {
    setErrorPago('')

    if (!autenticado || !token) {
      navigate('/login')
      return
    }

    if (carrito.length === 0 || procesando) return

     setProcesando(true)
        try {
          const items = carrito.map(item => ({
            producto_id: item.producto_id ?? item.id,
            cantidad: item.cantidad,
          }))
          const pedidoCreado = await crearPedido(token, items)
          const pedidoId = pedidoCreado.pedido_id
          const montoTotal = Number(pedidoCreado.total ?? totalPrecio)
          const tienda = carrito[0]?.establecimiento || 'BiteBack'


      const qrData = await generarCobroCodiQR({
        pedidoId,
        monto: montoTotal,
        concepto: `BiteBack ${tienda}`
      })

      setCobroActivo({
        pedidoId,
        monto: montoTotal,
        qrBase64: qrData.qr_base64,
        numRef: qrData.numRef,
        cobroId: qrData.cobroId
      })
    } catch (err) {
      setErrorPago(err.message || 'Ocurrió un error al iniciar el pago con CoDi.')
    } finally {
      setProcesando(false)
    }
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

        {pagoConfirmado ? (
          <div className="carrito-resumen" style={{ textAlign: 'center', padding: '1.5rem' }}>
            <CheckCircle2 size={56} color="#16a34a" style={{ margin: '0 auto 0.75rem' }} />
            <h2>¡Pago CoDi confirmado!</h2>
            <p>Tu pedido #{pagoConfirmado.pedidoId} ya está listo para recoger.</p>
            {pagoConfirmado.codigoRecoleccion && (
  <div style={{ background: '#ffffff', padding: 12, display: 'inline-block', borderRadius: 8, marginTop: '0.75rem' }}>
    <QRCodeSVG value={`BITEBACK-RECOGIDA:${pagoConfirmado.codigoRecoleccion}`} size={160} />
  </div>
)}
            <div
              style={{
                margin: '1.25rem 0',
                padding: '1rem',
                borderRadius: '12px',
                background: 'rgba(22, 163, 74, 0.12)',
                border: '1px dashed #16a34a'
              }}
            >
              <small style={{ display: 'block', opacity: 0.8 }}>
                Código de recolección en tienda
              </small>
              <strong style={{ fontSize: '1.9rem', letterSpacing: '0.2em' }}>
                {pagoConfirmado.codigoRecoleccion || 'LISTO'}
              </strong>
            </div>

            <button
              className="carrito-pagar"
              onClick={() => {
                setPagoConfirmado(null)
                setCobroActivo(null)
                navigate('/')
              }}
            >
              Volver al inicio
            </button>
          </div>
        ) : cobroActivo ? (
          <div className="carrito-resumen" style={{ textAlign: 'center', padding: '1.5rem' }}>
            <QrCode size={32} style={{ margin: '0 auto 0.5rem' }} />
            <h2>Paga con CoDi</h2>
            <p>Escanea este código QR desde la app de tu banco</p>

            <div
              style={{
                background: '#ffffff',
                padding: '1rem',
                borderRadius: '14px',
                display: 'inline-block',
                margin: '1rem auto'
              }}
            >
              <img
                src={cobroActivo.qrBase64}
                alt="Código QR CoDi"
                width={220}
                height={220}
              />
            </div>

            <p style={{ margin: '0.25rem 0' }}>
              <strong>Total a pagar: ${cobroActivo.monto.toFixed(2)} MXN</strong>
            </p>
            <p style={{ fontSize: '0.85rem', opacity: 0.75 }}>
              Referencia CoDi: {cobroActivo.numRef} · Pedido #{cobroActivo.pedidoId}
            </p>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                marginTop: '1rem',
                fontSize: '0.9rem'
              }}
            >
              <Loader2 size={18} className="spin" />
              <span>Esperando confirmación de pago CoDi...</span>
            </div>

            {errorPago && (
              <p style={{ color: '#dc2626', marginTop: '0.75rem' }}>{errorPago}</p>
            )}
          </div>
        ) : (
          <>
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

                  {errorPago && (
                    <p style={{ color: '#dc2626', marginBottom: '0.75rem', fontSize: '0.9rem' }}>
                      {errorPago}
                    </p>
                  )}

                  <button
                    className="carrito-pagar"
                    onClick={manejarContinuarAlPago}
                    disabled={procesando}
                  >
                    {procesando ? 'Generando cobro CoDi...' : 'Continuar al pago'}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </section>
    </>
  )
}

export default Carrito