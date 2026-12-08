import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { llamarApi } from '../api.js';
import { useSesion } from '../sesion.jsx';
import { colones, fechaCorta } from '../formato.js';
import Campo from '../componentes/Campo.jsx';
import Afiche from '../componentes/Afiche.jsx';

const tarjetasPrueba = [
  ['4111 1111 1111 1111', 'Pago aprobado'],
  ['4000 0000 0000 0002', 'Rechazado por fondos insuficientes'],
  ['4000 0000 0000 0003', 'Tarjeta bloqueada'],
  ['4000 0000 0000 0009', 'Error al procesar'],
];

// Agrupa los dígitos de la tarjeta de 4 en 4 mientras se escribe
const formatoTarjeta = (valor) => valor.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');

// Agrega la barra del vencimiento: 0828 → 08/28
function formatoVencimiento(valor) {
  const digitos = valor.replace(/\D/g, '').slice(0, 4);
  return digitos.length > 2 ? `${digitos.slice(0, 2)}/${digitos.slice(2)}` : digitos;
}

const reloj = (segundos) => `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;

export default function Pago() {
  const { id } = useParams();
  const { token } = useSesion();
  const navegar = useNavigate();
  const [reserva, setReserva] = useState(null);
  const [error, setError] = useState('');
  const [segundos, setSegundos] = useState(0);
  const [tarjeta, setTarjeta] = useState({ numero: '', nombre: '', vencimiento: '', cvv: '' });
  const [errores, setErrores] = useState({});
  const [rechazo, setRechazo] = useState('');
  const [pagando, setPagando] = useState(false);

  useEffect(() => {
    llamarApi(`/reservas/${id}`, { token })
      .then(({ reserva: datos }) => {
        if (datos.estado === 'Pagada') navegar(`/compras/${id}`, { replace: true });
        setReserva(datos);
        setSegundos(datos.estado === 'Activa' ? datos.segundos_restantes : 0);
      })
      .catch((fallo) => setError(fallo.message));
  }, [id]);

  // Cuenta regresiva de la reserva
  useEffect(() => {
    if (!reserva || segundos <= 0) return undefined;
    const temporizador = setTimeout(() => setSegundos(segundos - 1), 1000);
    return () => clearTimeout(temporizador);
  }, [reserva, segundos]);

  function cambiar(campo, valor) {
    const formatos = { numero: formatoTarjeta, vencimiento: formatoVencimiento, cvv: (v) => v.replace(/\D/g, '').slice(0, 3) };
    setTarjeta({ ...tarjeta, [campo]: formatos[campo] ? formatos[campo](valor) : valor });
  }

  async function pagar(evento) {
    evento.preventDefault();
    setPagando(true);
    setErrores({});
    setRechazo('');
    try {
      await llamarApi('/pagos', { metodo: 'POST', datos: { reserva_id: id, ...tarjeta }, token });
      navegar(`/compras/${id}?nueva=1`, { replace: true });
    } catch (fallo) {
      setErrores(fallo.errores);
      if (!Object.keys(fallo.errores).length) setRechazo(fallo.message);
      if (fallo.estado === 409) setSegundos(0);
      setPagando(false);
    }
  }

  async function cancelar() {
    await llamarApi(`/reservas/${id}`, { metodo: 'DELETE', token }).catch(() => {});
    navegar(`/eventos/${reserva.evento.id}`, { replace: true });
  }

  if (error) {
    return (
      <main className="contenedor vacio">
        <h2>{error}</h2>
        <Link to="/" className="btn">Ver la cartelera</Link>
      </main>
    );
  }
  if (!reserva) return <main className="contenedor"><p className="texto-suave cargando">Cargando tu reserva...</p></main>;

  const vencida = segundos <= 0;

  return (
    <main className="contenedor pago">
      <div>
        <h1>Pagá tus entradas</h1>
        {vencida ? (
          <div className="vencida">
            <p className="alerta alerta--error" role="alert">Tu reserva venció y las entradas volvieron a estar disponibles.</p>
            <Link to={`/eventos/${reserva.evento.id}`} className="btn">Volver a elegir entradas</Link>
          </div>
        ) : (
          <>
            <p className="pago__intro">Revisá el monto e ingresá los datos de tu tarjeta.</p>
            <form className="formulario formulario--tarjeta" onSubmit={pagar} noValidate>
              {rechazo && <p className="alerta alerta--error formulario__completo" role="alert">{rechazo} Podés intentar de nuevo mientras tu reserva siga activa.</p>}
              <div className="formulario__completo">
                <Campo etiqueta="Número de tarjeta" nombre="numero" inputMode="numeric" autoComplete="cc-number" value={tarjeta.numero} onChange={(e) => cambiar('numero', e.target.value)} error={errores.numero} />
              </div>
              <div className="formulario__completo">
                <Campo etiqueta="Nombre en la tarjeta" nombre="nombre" autoComplete="cc-name" value={tarjeta.nombre} onChange={(e) => cambiar('nombre', e.target.value)} error={errores.nombre} />
              </div>
              <Campo etiqueta="Vencimiento" nombre="vencimiento" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={tarjeta.vencimiento} onChange={(e) => cambiar('vencimiento', e.target.value)} error={errores.vencimiento} />
              <Campo etiqueta="CVV" nombre="cvv" inputMode="numeric" autoComplete="cc-csc" value={tarjeta.cvv} onChange={(e) => cambiar('cvv', e.target.value)} error={errores.cvv} ayuda="Los 3 números de atrás" />
              <button className="btn btn--ancho formulario__completo" disabled={pagando}>{pagando ? 'Procesando el pago...' : `Pagar ${colones(reserva.monto_total)}`}</button>
              <button type="button" className="enlace enlace--suave formulario__completo" onClick={cancelar} disabled={pagando}>Cancelar la compra</button>
            </form>
          </>
        )}
        <details className="pruebas">
          <summary>Esta es una pasarela de prueba: no se cobra dinero real. Ver tarjetas de prueba</summary>
          <table>
            <tbody>
              {tarjetasPrueba.map(([numero, resultado]) => <tr key={numero}><td>{numero}</td><td>{resultado}</td></tr>)}
            </tbody>
          </table>
          <p>Cualquier vencimiento futuro y cualquier CVV de 3 dígitos. Guardamos solo los últimos 4 dígitos de la tarjeta.</p>
        </details>
      </div>

      <aside className="boleto" aria-label="Resumen de la compra">
        <div className={`boleto__reloj${vencida ? ' boleto__reloj--vencido' : ''}`}>
          <span>{vencida ? 'Reserva vencida' : 'Tu reserva vence en'}</span>
          <b aria-live="off">{reloj(segundos)}</b>
        </div>
        <div className="boleto__cuerpo">
          <div className="boleto__evento">
            <Afiche evento={reserva.evento} tamano="mini" conSubtitulo={false} />
            <div>
              <h2>{reserva.evento.nombre}</h2>
              <p>{fechaCorta(reserva.evento.fecha_hora)}<br />{reserva.evento.lugar}, {reserva.evento.ciudad}</p>
            </div>
          </div>
        </div>
        <div className="boleto__corte" aria-hidden="true" />
        <div className="boleto__cuerpo">
          <div className="boleto__fila"><span>{reserva.cantidad} {reserva.cantidad === 1 ? 'entrada' : 'entradas'} en {reserva.sector}</span><span>{colones(reserva.monto_total)}</span></div>
          <div className="boleto__fila boleto__fila--total"><span>Total</span><span>{colones(reserva.monto_total)}</span></div>
        </div>
      </aside>
    </main>
  );
}
