import { useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'

import { AuthProvider } from './context/AuthContext'
import { CarritoProvider } from './context/CarritoContext'

import Home from './pages/consumidor/Home'
import Explorar from './pages/consumidor/Explorar'
import Carrito from './pages/consumidor/Carrito'
import Login from './pages/consumidor/Login'

import './App.css'

function App() {
  const [role, setRole] = useState('comprador')

  return (
    <BrowserRouter>
      <AuthProvider>
        <CarritoProvider>

          <main className="mobile-app">
            <Routes>

              <Route
                path="/"
                element={
                  <Home role={role} setRole={setRole} />
                }
              />

              <Route path="/explorar" element={<Explorar />} />
              <Route path="/carrito" element={<Carrito />} />
              <Route path="/login" element={<Login />} />

            </Routes>
          </main>

        </CarritoProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App