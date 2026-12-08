import { ShoppingBasket } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Header from '../../components/compartido/Header'
import SelectorRol from '../../components/compartido/SelectorRol'
import TarjetaAccion from '../../components/compartido/TarjetaAccion'
import './Home.css'

function Home({ role, setRole }) {
  const navigate = useNavigate()

  return (
    <>
      <Header title="Inicio" />

      <section className="home-content">

        <h2>Bite Back</h2>
        <p>Buena comida. Nuevas oportunidades.</p>

        <SelectorRol role={role} setRole={setRole} />

        <TarjetaAccion
          titulo="Explorar productos"
          descripcion="Rescata alimentos deliciosos a precios increíbles."
          icono={<ShoppingBasket size={24} />}
          onClick={() => navigate('/explorar')}
        />

      </section>
    </>
  )
}

export default Home