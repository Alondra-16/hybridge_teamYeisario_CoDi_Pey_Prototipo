import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Search, ShoppingCart } from 'lucide-react'
import Header from '../../components/compartido/Header'
import TarjetaProducto from '../../components/consumidor/TarjetaProducto'
import { obtenerProductos } from '../../services/productos'
import { useCarrito } from '../../context/CarritoContext'
import './Explorar.css'
import './ExplorarCarrito.css'

const categorias = [
  { valor: 'todos', nombre: 'Todos' },
  { valor: 'comida', nombre: 'Comida' },
  { valor: 'panaderia', nombre: 'Panadería' },
  { valor: 'postres', nombre: 'Postres' },
  { valor: 'saludable', nombre: 'Saludable' },
  { valor: 'bebidas', nombre: 'Bebidas' }
]

const normalizar = (txt) => String(txt ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const equivalencias = { panaderia: 'panaderia', 'comida corrida': 'comida', cafeteria: 'bebidas', postres: 'postres', frescos: 'saludable' }

function Explorar() {
  const navigate = useNavigate()
  const { agregarProducto, totalCantidad } = useCarrito()

  const contenidoRef = useRef(null)
  const flotanteRef = useRef(null)
  const cantidadAnterior = useRef(totalCantidad)
  const animacionRef = useRef(null)
  const [contenedorCarrito, setContenedorCarrito] = useState(null)

  useEffect(() => {
    setContenedorCarrito(contenidoRef.current?.closest('.comprador-phone') ?? null)
    return () => animacionRef.current?.cancel()
  }, [])

  useEffect(() => {
    const aumento = totalCantidad > cantidadAnterior.current
    cantidadAnterior.current = totalCantidad
    if (!aumento || !flotanteRef.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    animacionRef.current?.cancel()
    animacionRef.current = flotanteRef.current.animate?.([
      { transform: 'scale(1)' },
      { transform: 'scale(1.12)', offset: 0.42 },
      { transform: 'scale(1)' }
    ], { duration: 340, easing: 'ease-in-out' })
  }, [totalCantidad])

  const abrirCarrito = () => navigate('/carrito')
  const etiquetaCarrito = `Abrir carrito, ${totalCantidad} productos`

  const [productos, setProductos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState('todos')

  useEffect(() => {
    async function cargarProductos() {
      try {
        const datos = await obtenerProductos()
        setProductos(datos)
      } catch (error) {
        setError(error.message)
      } finally {
        setCargando(false)
      }
    }

    cargarProductos()
  }, [])

  const productosFiltrados = productos.filter(producto => {
    const coincideBusqueda = normalizar(producto.nombre).includes(normalizar(busqueda))

    const coincideCategoria =
      categoria === 'todos' || (equivalencias[normalizar(producto.categoria)] || normalizar(producto.categoria)) === categoria

    return coincideBusqueda && coincideCategoria
  })

  return (
    <>
      <Header title="Explorar" />

      <section ref={contenidoRef} className="explorar-content explorar-con-carrito-flotante">
        <div className="explorar-titulo">
          <div>
            <h2>Rescata algo delicioso</h2>
            <p>Buena comida. Menos desperdicio.</p>
          </div>

          <button
            className="explorar-carrito"
            type="button"
            onClick={abrirCarrito}
            aria-label={etiquetaCarrito}
          >
            <ShoppingCart size={23} aria-hidden="true" />
            <span aria-hidden="true">{totalCantidad}</span>
          </button>
        </div>

        <div className="explorar-buscador">
          <Search size={20} />

          <input
            type="search"
            placeholder="¿Qué se te antoja hoy?"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
          />
        </div>

        <div className="explorar-categorias">
          {categorias.map(item => (
            <button
              key={item.valor}
              className={categoria === item.valor ? 'active' : ''}
              onClick={() => setCategoria(item.valor)}
            >
              {item.nombre}
            </button>
          ))}
        </div>

        {cargando && (
          <p className="explorar-mensaje">Cargando productos...</p>
        )}

        {error && (
          <p className="explorar-mensaje">{error}</p>
        )}

        {!cargando && !error && (
          <>
            <div className="explorar-resultados">
              <h3>Alimentos disponibles</h3>
              <span>{productosFiltrados.length}</span>
            </div>

            <div className="explorar-grid">
              {productosFiltrados.map(producto => (
                <TarjetaProducto
                  key={producto.id}
                  producto={producto}
                  onAgregar={agregarProducto}
                />
              ))}
            </div>

            {productosFiltrados.length === 0 && (
              <p className="explorar-mensaje">
                No encontramos productos.
              </p>
            )}
          </>
        )}
      </section>

      {contenedorCarrito && createPortal(
        <button
          ref={flotanteRef}
          type="button"
          className="bb-explorar-carrito-flotante"
          onClick={abrirCarrito}
          aria-label={etiquetaCarrito}
          title="Abrir carrito"
        >
          <ShoppingCart size={26} aria-hidden="true" />
          <span className="bb-carrito-flotante-contador" aria-hidden="true">
            {totalCantidad}
          </span>
        </button>,
        contenedorCarrito
      )}
    </>
  )
}

export default Explorar