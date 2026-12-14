import './TarjetaAccion.css'

function TarjetaAccion({ titulo, descripcion, icono, onClick }) {
  return (
    <button className="tarjeta-accion" onClick={onClick}>
      <span className="tarjeta-icono">
        {icono}
      </span>

      <h2>{titulo}</h2>

      <p>{descripcion}</p>
    </button>
  )
}

export default TarjetaAccion