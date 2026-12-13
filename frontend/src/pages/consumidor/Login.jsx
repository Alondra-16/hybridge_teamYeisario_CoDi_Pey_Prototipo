import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Leaf, Mail, Lock, User, ArrowLeft, Store, ShoppingBag } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import './Login.css'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, registro } = useAuth()

  const [esRegistro, setEsRegistro] = useState(false)
  const [rolRegistro, setRolRegistro] = useState('comprador')
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  async function manejarEnvio(e) {
    e.preventDefault()
    setError('')
    setCargando(true)

    try {
      let usuario

      if (esRegistro) {
        usuario = await registro(
          nombre,
          email,
          password,
          rolRegistro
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
    setEsRegistro(!esRegistro)
    setError('')
  }

  return (
    <section className="login-content">

      <button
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
            ? 'Elige tu tipo de cuenta para comenzar.'
            : 'Inicia sesión para continuar.'}
        </p>

        <form onSubmit={manejarEnvio}>

          {esRegistro && (
            <>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <button
                  type="button"
                  onClick={() => setRolRegistro('comprador')}
                  style={{
                    flex: 1,
                    padding: '0.6rem',
                    borderRadius: '10px',
                    border: rolRegistro === 'comprador' ? '2px solid #22c55e' : '1px solid #444',
                    background: rolRegistro === 'comprador' ? 'rgba(34, 197, 94, 0.15)' : 'transparent',
                    color: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                >
                  <ShoppingBag size={16} />
                  Comprador
                </button>

                <button
                  type="button"
                  onClick={() => setRolRegistro('comerciante')}
                  style={{
                    flex: 1,
                    padding: '0.6rem',
                    borderRadius: '10px',
                    border: rolRegistro === 'comerciante' ? '2px solid #22c55e' : '1px solid #444',
                    background: rolRegistro === 'comerciante' ? 'rgba(34, 197, 94, 0.15)' : 'transparent',
                    color: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                >
                  <Store size={16} />
                  Comerciante
                </button>
              </div>

              <label className="login-campo">
                Nombre

                <div className="login-input">
                  <User size={18} />
                  <input
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    placeholder="Tu nombre"
                    minLength={2}
                    maxLength={80}
                    required
                  />
                </div>
              </label>
            </>
          )}

          <label className="login-campo">
            Correo electrónico

            <div className="login-input">
              <Mail size={18} />
              <input
                type="email"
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
                type="password"
                placeholder="Tu contraseña"
                value={password}
                onChange={e => setPassword(e.target.value)}
                minLength={6}
                maxLength={72}
                required
              />
            </div>
          </label>

          {error && (
            <p className="login-error">{error}</p>
          )}

          <button
            className="login-submit"
            disabled={cargando}
            type="submit"
          >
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

          <button type="button" onClick={cambiarModo}>
            {esRegistro ? 'Inicia sesión' : 'Regístrate'}
          </button>
        </div>

      </div>
    </section>
  )
}

export default Login