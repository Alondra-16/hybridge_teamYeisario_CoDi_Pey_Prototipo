import { useState } from 'react'
import './App.css'
import Home from './pages/consumidor/Home'

function App() {
  const [role, setRole] = useState('comprador')

  return (
    <main className="mobile-app">
      <Home role={role} setRole={setRole} />
    </main>
  )
}

export default App