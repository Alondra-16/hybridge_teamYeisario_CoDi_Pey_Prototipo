import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Leaf, Mail, Lock, User, ArrowLeft, Eye, EyeOff, AlertTriangle, LoaderCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import './Login.css'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, registro } = useAuth()

  const [esRegistro, setEsRegistro] = useState(false)
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mostrarPassword, setMostrarPassword] = useState(false)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  async function manejarEnvio(e) {
    e.preventDefault()
    if (cargando) return
    setError('')
    setCargando(true)

    try {
      let usuario

      if (esRegistro) {
        usuario = await registro(
          nombre,
          email,
          password,
          'comprador'
        )
      } else {
        usuario = await login(email, password)
      }

      if (usuario.rol !== 'comprador') {
        navigate('/')
        return
      }

      navigate(
        location.state?.desde || '/explorar',
        { replace: true }
      )

    } catch (error) {
      setError(error.message)
    } finally {
      setCargando(false)
    }
  }

  function cambiarModo() {
    if (cargando) return
    setMostrarPassword(false)
    setEsRegistro(!esRegistro)
    setError('')
  }

  return (
    <section className="login-content">

      <button
        type="button"
        className="login-regresar"
        onClick={() => navigate('/')}
      >
        <ArrowLeft size={20} />
        Volver
      </button>

      <div className="login-marca">
        <div className="login-logo">
          <Leaf size={36} />
        </div>

        <h1>Bite Back</h1>
        <p>Buena comida. Nuevas oportunidades.</p>
      </div>

      <div className="login-card">

        <h2>
          {esRegistro ? 'Crea tu cuenta' : '¡Bienvenido de nuevo!'}
        </h2>

        <p className="login-subtitulo">
          {esRegistro
            ? 'Comienza a rescatar alimentos.'
            : 'Inicia sesión para continuar.'}
        </p>

        <form onSubmit={manejarEnvio}>

          {esRegistro && (
            <label className="login-campo">
              Nombre

              <div className="login-input">
                <User size={18} />
                <input
                  autoComplete="name"
                  value={nombre}
                  onChange={e => setNombre(e.target.value)}
                  placeholder="Tu nombre"
                  minLength={2}
                  maxLength={80}
                  required
                />
              </div>
            </label>
          )}

          <label className="login-campo">
            Correo electrónico

            <div className="login-input">
              <Mail size={18} />
              <input
                type="email"
                autoComplete="email"
                placeholder="correo@ejemplo.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
          </label>

          <label className="login-campo">
            Contraseña

            <div className="login-input">
              <Lock size={18} />
              <input
                type={mostrarPassword ? "text" : "password"}
                autoComplete={esRegistro ? "new-password" : "current-password"}
                placeholder="Tu contraseña"
                value={password}
                onChange={e => setPassword(e.target.value)}
                minLength={6}
                maxLength={72}
                required
              />
              <button type="button" className="login-eye"
                aria-label={mostrarPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                aria-pressed={mostrarPassword}
                onClick={() => setMostrarPassword(v => !v)}>
                {mostrarPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </label>

          {error && (
            <div className="login-error" role="alert"><AlertTriangle size={20} /><span>{error}</span></div>
          )}

          <button
            className="login-submit"
            disabled={cargando}
            type="submit"
          >
            {cargando && <LoaderCircle className="login-spinner" size={19} aria-hidden="true" />}
            {cargando
              ? 'Cargando...'
              : esRegistro
                ? 'Crear cuenta'
                : 'Iniciar sesión'}
          </button>

        </form>

        <div className="login-alternar">
          <span>
            {esRegistro
              ? '¿Ya tienes una cuenta?'
              : '¿Todavía no tienes cuenta?'}
          </span>

          <button type="button" disabled={cargando} onClick={cambiarModo}>
            {esRegistro ? 'Inicia sesión' : 'Regístrate'}
          </button>
        </div>

      </div>
    </section>
  )
}

export default Login