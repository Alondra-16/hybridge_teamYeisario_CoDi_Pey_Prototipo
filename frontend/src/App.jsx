import { useState, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";
import { CarritoProvider } from "./context/CarritoContext";
import { ThemeProvider } from "./context/ThemeContext";

import Home from "./pages/consumidor/Home";
import Explorar from "./pages/consumidor/Explorar";
import Carrito from "./pages/consumidor/Carrito";
import Login from "./pages/consumidor/Login";
import HomeVendedor from "./pages/vendedor/HomeVendedor";

import AjustesGenerales from "./pages/compartido/AjustesGenerales";
import "./App.css";
import './DarkMode.css'

function MarcoComprador({ children }) {
  return (
    <div className="app-shell comprador-shell">
      <div className="phone comprador-phone">

        <div className="status">
          <span>9:41</span>
          <span className="status-icons">
            ●●●　◖　▰
          </span>
        </div>

        <div className="comprador-screen">
          {children}
        </div>

        <div className="home-indicator" />

      </div>
    </div>
  );
}

// La selección visual no concede permisos: se exige una sesión de comerciante.
function AccesoVendedor({ role, setRole }) {
  const { autenticado, usuario } = useAuth();

  if (!autenticado || usuario?.rol !== "comerciante") {
    return <Navigate to="/login" state={{ rol: "comerciante", desde: "/" }} replace />;
  }

  return <HomeVendedor key={usuario.id} role={role} setRole={setRole} />;
}

function AjustesPorCuenta() {
  const { rolActivo, usuario } = useAuth();
  return <AjustesGenerales key={`${rolActivo}:${usuario?.id ?? 'invitado'}`} />;
}

function App() {
  return <ThemeProvider><BrowserRouter><Aplicacion /></BrowserRouter></ThemeProvider>;
}

function Aplicacion() {
  const location = useLocation();
  const [role, guardarRole] = useState(() => sessionStorage.getItem('biteback-modo') === 'vendedor' ? 'vendedor' : 'comprador');
  function setRole(next) {
    guardarRole(next);
    sessionStorage.setItem('biteback-modo', next);
  }
  useEffect(() => {
    if (['/carrito', '/explorar'].includes(location.pathname)) setRole('comprador');
  }, [location.pathname]);
  const rolActivo = location.pathname === '/login'
    ? (location.state?.rol || (role === 'vendedor' ? 'comerciante' : 'comprador'))
    : ['/carrito', '/explorar'].includes(location.pathname) ? 'comprador'
    : role === 'vendedor' ? 'comerciante' : 'comprador';

  return (
        <AuthProvider rolActivo={rolActivo}>
          <CarritoProvider>
            <Routes>

              <Route
                path="/"
                element={
                  role === "vendedor" ? (
                    <AccesoVendedor
                      role={role}
                      setRole={setRole}
                    />
                  ) : (
                    <MarcoComprador>
                      <Home
                        role={role}
                        setRole={setRole}
                      />
                    </MarcoComprador>
                  )
                }
              />

              <Route
                path="/explorar"
                element={
                  <MarcoComprador>
                    <Explorar />
                  </MarcoComprador>
                }
              />

              <Route
                path="/carrito"
                element={
                  <MarcoComprador>
                    <Carrito />
                  </MarcoComprador>
                }
              />

              <Route
                path="/login"
                element={
                  <MarcoComprador>
                    <Login setRole={setRole} />
                  </MarcoComprador>
                }
              />

              <Route path="/ajustes" element={<MarcoComprador><AjustesPorCuenta /></MarcoComprador>} />
            </Routes>
          </CarritoProvider>
        </AuthProvider>

  );
}

export default App;