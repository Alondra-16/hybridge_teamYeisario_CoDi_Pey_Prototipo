import { useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/consumidor/Home'
import Explorar from './pages/consumidor/Explorar'
import './App.css'

function App() {
  const [role, setRole] = useState('comprador')

  return (
    <BrowserRouter>
      <main className="mobile-app">
        <Routes>

          <Route
            path="/"
            element={<Home role={role} setRole={setRole} />}
          />

          <Route
            path="/explorar"
            element={<Explorar />}
          />

        </Routes>
      </main>
    </BrowserRouter>
  )
}

export default App