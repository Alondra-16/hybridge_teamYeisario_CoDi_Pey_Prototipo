import { createContext, useContext, useState, useEffect } from 'react'

const CarritoContext = createContext()

export function CarritoProvider({ children }) {
  const [carrito, setCarrito] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('biteback-carrito')
      ) || []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem(
      'biteback-carrito',
      JSON.stringify(carrito)
    )
  }, [carrito])

  function agregarProducto(producto) {
    if (producto.stock <= 0) return

    if (
      carrito.length > 0 &&
      carrito.some(
        item => item.establecimiento_id !== producto.establecimiento_id
      )
    ) {
      alert(
        'Solo puedes comprar productos de un establecimiento por pedido.'
      )
      return
    }

    setCarrito(anterior => {
      const existente = anterior.find(
        item => item.id === producto.id
      )

      if (existente) {
        return anterior.map(item =>
          item.id === producto.id
            ? {
                ...item,
                ...producto,
                cantidad: Math.min(
                  item.cantidad + 1,
                  producto.stock,
                  50
                )
              }
            : item
        )
      }

      return [...anterior, { ...producto, cantidad: 1 }]
    })
  }

  function disminuirCantidad(id) {
    setCarrito(anterior =>
      anterior
        .map(item =>
          item.id === id
            ? { ...item, cantidad: item.cantidad - 1 }
            : item
        )
        .filter(item => item.cantidad > 0)
    )
  }

  function eliminarProducto(id) {
    setCarrito(anterior =>
      anterior.filter(item => item.id !== id)
    )
  }

  function vaciarCarrito() {
    setCarrito([])
  }

  const totalCantidad = carrito.reduce(
    (total, item) => total + item.cantidad,
    0
  )

  const totalPrecio = carrito.reduce(
    (total, item) =>
      total + item.precio_actual * item.cantidad,
    0
  )

  const totalAhorro = carrito.reduce(
    (total, item) =>
      total +
      (item.precio_original - item.precio_actual) *
      item.cantidad,
    0
  )

  return (
    <CarritoContext.Provider value={{
      carrito,
      agregarProducto,
      disminuirCantidad,
      eliminarProducto,
      vaciarCarrito,
      totalCantidad,
      totalPrecio,
      totalAhorro
    }}>
      {children}
    </CarritoContext.Provider>
  )
}

export function useCarrito() {
  return useContext(CarritoContext)
}