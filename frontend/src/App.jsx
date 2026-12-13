import { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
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

function App() {
  const [role, setRole] = useState("comprador");

  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <CarritoProvider>
            <Routes>

              <Route
                path="/"
                element={
                  role === "vendedor" ? (
                    <HomeVendedor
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
                    <Login />
                  </MarcoComprador>
                }
              />

              <Route path="/ajustes" element={<MarcoComprador><AjustesGenerales /></MarcoComprador>} />
            </Routes>
          </CarritoProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;