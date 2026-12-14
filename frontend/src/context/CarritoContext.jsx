import { createContext, useContext, useState, useEffect } from 'react'

import { useAuth } from './AuthContext'

const CarritoContext = createContext()

export function CarritoProvider({ children }) {
  const { sesionDe } = useAuth()
  const id = sesionDe('comprador')?.usuario.id
  const clave = `biteback-carrito-v2-${id ?? 'invitado'}`
  return <CarritoPorCuenta storageKey={clave}>{children}</CarritoPorCuenta>
}

function CarritoPorCuenta({ children, storageKey }) {
  const [carritos, setCarritos] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('biteback-carritos-v2') || '{}') || {}
    } catch {
      return {}
    }
  })

  const invitado = 'biteback-carrito-v2-invitado'
  const carrito = carritos[storageKey] || []
  function setCarrito(update) {
    setCarritos(prev => ({ ...prev, [storageKey]: typeof update === 'function' ? update(prev[storageKey] || []) : update }))
  }
  useEffect(() => {
    try { localStorage.setItem('biteback-carritos-v2', JSON.stringify(carritos)) } catch { /* almacenamiento lleno */ }
  }, [carritos])
  useEffect(() => {
    if (storageKey === invitado) return
    setCarritos(prev => {
      if (!(prev[invitado]?.length) || prev[storageKey]?.length) return prev
      return { ...prev, [storageKey]: prev[invitado], [invitado]: [] }
    })
  }, [storageKey])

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