import { createContext, useContext, useState } from 'react'
import {
  iniciarSesion,
  registrarUsuario
} from '../services/auth'

const AuthContext = createContext()

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem('biteback-sesion')
      ) || null
    } catch {
      return null
    }
  })

  function guardarSesion(datos) {
    setSesion(datos)

    sessionStorage.setItem(
      'biteback-sesion',
      JSON.stringify(datos)
    )
  }

  async function login(email, password) {
    const datos = await iniciarSesion(email, password)
    guardarSesion(datos)
    return datos.usuario
  }

  async function registro(nombre, email, password, rol) {
    const datos = await registrarUsuario(
      nombre, email, password, rol
    )

    guardarSesion(datos)
    return datos.usuario
  }

  function cerrarSesion() {
    sessionStorage.removeItem('biteback-sesion')
    setSesion(null)
  }

  return (
    <AuthContext.Provider value={{
      usuario: sesion?.usuario || null,
      token: sesion?.token || null,
      autenticado: Boolean(sesion?.token),
      login,
      registro,
      cerrarSesion
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}