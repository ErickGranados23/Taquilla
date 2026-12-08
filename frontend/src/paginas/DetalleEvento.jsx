import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { llamarApi } from '../api.js';
import { useSesion } from '../sesion.jsx';
import { colones, fechaLarga, hora } from '../formato.js';
import Afiche from '../componentes/Afiche.jsx';

// Texto de entradas restantes; con pocas se resalta
function restantes(disponibles) {
  if (disponibles === 0) return { texto: 'Sin entradas disponibles', pocas: false };
  return { texto: disponibles === 1 ? 'Queda 1 entrada' : `Quedan ${disponibles} entradas`, pocas: disponibles <= 20 };
}

export default function DetalleEvento() {
  const { id } = useParams();
  const { usuario, token } = useSesion();
  const navegar = useNavigate();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [sectorId, setSectorId] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [errorCompra, setErrorCompra] = useState('');
  const [reservando, setReservando] = useState(false);

  useEffect(() => {
    llamarApi(`/eventos/${id}`)
      .then((respuesta) => {
        setDatos(respuesta);
        const primero = respuesta.evento.sectores.find((sector) => sector.disponibles > 0);
        if (primero) setSectorId(primero.id);
      })
      .catch((fallo) => setError(fallo.message));
  }, [id]);

  if (error) {
    return (
      <main className="contenedor vacio">
        <h2>{error}</h2>
        <Link to="/" className="btn">Ver la cartelera</Link>
      </main>
    );
  }
  if (!datos) return <main className="contenedor"><p className="texto-suave cargando">Cargando evento...</p></main>;

  const { evento, maximo_por_compra: maximo } = datos;
  const sector = evento.sectores.find((s) => s.id === sectorId);
  const tope = sector ? Math.min(maximo, sector.disponibles) : 1;
  const cancelado = evento.estado === 'Cancelado';

  function elegirSector(nuevo) {
    setSectorId(nuevo.id);
    setCantidad((actual) => Math.min(actual, Math.min(maximo, nuevo.disponibles)));
  }

  // Aparta las entradas y lleva a la pantalla de pago
  async function comprar() {
    if (!usuario) {
      navegar('/iniciar-sesion', { state: { desde: `/eventos/${evento.id}` } });
      return;
    }
    setReservando(true);
    setErrorCompra('');
    try {
      const { reserva } = await llamarApi('/reservas', { metodo: 'POST', datos: { sector_id: sectorId, cantidad }, token });
      navegar(`/pago/${reserva.id}`);
    } catch (fallo) {
      setErrorCompra(fallo.message);
      setReservando(false);
    }
  }

  return (
    <main className="contenedor">
      <Link to="/" className="volver">Volver a la cartelera</Link>
      <div className="detalle">
        <Afiche evento={evento} tamano="grande" />
        <div className="ficha">
          <span className="chip chip--estatico">{evento.categoria}</span>
          <h1>{evento.nombre}: {evento.subtitulo}</h1>
          <dl className="hechos">
            <div><dt>Fecha</dt><dd>{fechaLarga(evento.fecha_hora)}</dd></div>
            <div><dt>Hora</dt><dd>{hora(evento.fecha_hora)}</dd></div>
            <div><dt>Lugar</dt><dd>{evento.lugar}, {evento.ciudad}</dd></div>
          </dl>
          <p className="ficha__descripcion">{evento.descripcion}</p>

          {cancelado ? (
            <p className="alerta alerta--error">Este evento fue cancelado y ya no tiene entradas a la venta.</p>
          ) : (
            <section className="compra" aria-labelledby="titulo-sector">
              <fieldset className="compra__sectores">
                <legend id="titulo-sector"><h2>Elegí tu sector</h2></legend>
                {evento.sectores.map((s) => {
                  const quedan = restantes(s.disponibles);
                  const agotado = s.disponibles === 0;
                  return (
                    <label key={s.id} className={`sector${s.id === sectorId ? ' sector--elegido' : ''}${agotado ? ' sector--agotado' : ''}`}>
                      <input type="radio" name="sector" value={s.id} checked={s.id === sectorId} disabled={agotado} onChange={() => elegirSector(s)} />
                      <span className="sector__radio" aria-hidden="true" />
                      <span>
                        <span className="sector__nombre">{s.nombre}</span>
                        <span className={`sector__quedan${quedan.pocas ? ' sector__quedan--pocas' : ''}`}>{quedan.texto}</span>
                      </span>
                      <span className="sector__precio">{agotado ? 'Agotado' : colones(s.precio)}</span>
                    </label>
                  );
                })}
              </fieldset>

              <div className="compra__total">
                <div className="cantidad">
                  <span id="titulo-cantidad">Cantidad</span>
                  <div className="contador" role="group" aria-labelledby="titulo-cantidad">
                    <button type="button" aria-label="Quitar una entrada" disabled={!sector || cantidad <= 1} onClick={() => setCantidad(cantidad - 1)}>−</button>
                    <span aria-live="polite">{cantidad}</span>
                    <button type="button" aria-label="Agregar una entrada" disabled={!sector || cantidad >= tope} onClick={() => setCantidad(cantidad + 1)}>+</button>
                  </div>
                </div>
                <div className="linea-total"><span>Total</span><b>{sector ? colones(sector.precio * cantidad) : '₡0'}</b></div>
                {errorCompra && <p className="alerta alerta--error" role="alert">{errorCompra}</p>}
                <button type="button" className="btn btn--ancho" disabled={!sector || reservando} onClick={comprar}>{reservando ? 'Apartando entradas...' : 'Comprar entradas'}</button>
                <p className="nota">Máximo {maximo} entradas por compra. Te las apartamos 10 minutos mientras pagás.</p>
                {usuario && usuario.rol !== 'Cliente' && <p className="nota">Para comprar entradas usá una cuenta de cliente.</p>}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
