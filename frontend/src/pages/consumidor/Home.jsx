import Header from '../../components/compartido/Header'
import SelectorRol from '../../components/compartido/SelectorRol'
import './Home.css'

function Home({ role, setRole }) {
  return (
    <>
      <Header title="Inicio" />

      <section className="home-content">
        <h2>Bite Back</h2>
        <p>Buena comida. Nuevas oportunidades.</p>

        <SelectorRol role={role} setRole={setRole} />
      </section>
    </>
  )
}

export default Home