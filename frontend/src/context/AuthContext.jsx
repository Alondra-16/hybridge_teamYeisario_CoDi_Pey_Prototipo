import { createContext, useContext, useState, useEffect } from 'react'
import { iniciarSesion, registrarUsuario, actualizarPerfil, cambiarPassword } from '../services/auth'

const AuthContext = createContext()
const KEY = 'biteback-sesiones-v2'
const roles = ['comprador', 'comerciante']
function vigente(s, rol) {
  try {
    const payload = s.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(payload))
    return s.usuario.rol === rol && claims.rol === rol && String(s.usuario.id) === claims.sub && claims.exp * 1000 > Date.now()
  } catch { return false }
}
function leerSesiones() {
  try {
    const data = JSON.parse(sessionStorage.getItem(KEY) || '{}')
    const anterior = JSON.parse(sessionStorage.getItem('biteback-sesion') || 'null')
    if (!sessionStorage.getItem(KEY) && roles.includes(anterior?.usuario?.rol)) data[anterior.usuario.rol] = anterior
    return Object.fromEntries(roles.filter(r => vigente(data[r], r)).map(r => [r, data[r]]))
  } catch { return {} }
}
export function AuthProvider({ children, rolActivo = 'comprador' }) {
  const [sesiones, setSesiones] = useState(leerSesiones)
  const [, setReloj] = useState(0)
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(sesiones))
      sessionStorage.removeItem('biteback-sesion')
    } catch { /* la sesión sigue disponible en memoria */ }
  }, [sesiones])
  useEffect(() => {
    const timer = setInterval(() => setReloj(n => n + 1), 15000)
    return () => clearInterval(timer)
  }, [])
  function sesionDe(rol) {
    return vigente(sesiones[rol], rol) ? sesiones[rol] : null
  }
  function guardarSesion(datos, rol) {
    if (!vigente(datos, rol)) throw new Error('La sesión recibida no es válida.')
    setSesiones(prev => ({ ...prev, [rol]: datos }))
    return datos.usuario
  }
  async function login(email, password, rolRequerido = rolActivo) {
    const datos = await iniciarSesion(email, password)
    if (datos.usuario?.rol !== rolRequerido) throw new Error(rolRequerido === 'comprador' ? 'Utiliza una cuenta de comprador.' : 'Utiliza una cuenta de vendedor.')
    return guardarSesion(datos, rolRequerido)
  }
  async function registro(nombre, email, password, rol = rolActivo) {
    return guardarSesion(await registrarUsuario(nombre, email, password, rol), rol)
  }
  async function editarPerfil(datos) {
    const actual = sesionDe(rolActivo)
    if (!actual) throw new Error('Inicia sesión para continuar.')
    const usuario = await actualizarPerfil(actual.token, datos)
    if (String(usuario.id) !== String(actual.usuario.id) || usuario.rol !== rolActivo) {
      throw new Error('La respuesta no corresponde a tu cuenta.')
    }
    // No sobrescribir otra cuenta si se cambió de sesión durante la solicitud.
    setSesiones(prev => prev[rolActivo]?.token === actual.token
      ? { ...prev, [rolActivo]: { ...prev[rolActivo], usuario } } : prev)
    return usuario
  }
  async function editarPassword(actual, nueva) {
    const sesion = sesionDe(rolActivo)
    if (!sesion) throw new Error('Inicia sesión para continuar.')
    return cambiarPassword(sesion.token, actual, nueva)
  }
  function cerrarSesion(rol = rolActivo) {
    setSesiones(prev => { const next = {...prev}; delete next[rol]; return next })
  }
  const sesion = sesionDe(rolActivo)
  return <AuthContext.Provider value={{ usuario: sesion?.usuario || null, token: sesion?.token || null, autenticado: Boolean(sesion), rolActivo, sesionDe, login, registro, cerrarSesion, editarPerfil, editarPassword }}>{children}</AuthContext.Provider>
}
export function useAuth() { return useContext(AuthContext) }
