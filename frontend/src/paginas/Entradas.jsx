import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { llamarApi } from '../api.js';
import { useSesion } from '../sesion.jsx';
import { colones, fechaCorta } from '../formato.js';
import CodigoQR from '../componentes/CodigoQR.jsx';

const claseEstado = { Válida: 'valida', Usada: 'usada', Anulada: 'anulada' };

export default function Entradas() {
  const { id } = useParams();
  const [parametros] = useSearchParams();
  const { token } = useSesion();
  const [compra, setCompra] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    llamarApi(`/compras/${id}`, { token }).then((datos) => setCompra(datos.compra)).catch((fallo) => setError(fallo.message));
  }, [id]);

  if (error) return <main className="contenedor vacio"><h2>{error}</h2><Link to="/mis-compras" className="btn">Ver mis compras</Link></main>;
  if (!compra) return <main className="contenedor"><p className="texto-suave cargando">Cargando tus entradas...</p></main>;

  const nueva = parametros.get('nueva') === '1';

  return (
    <main className="contenedor resultado">
      {nueva ? (
        <div className="resultado__titulo">
          <span className="resultado__icono" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
          </span>
          <h1>Pago aprobado. Tus entradas están listas.</h1>
        </div>
      ) : (
        <h1>Tus entradas</h1>
      )}
      {compra.transaccion && (
        <p className="resultado__intro">
          Transacción {compra.transaccion.codigo} por {colones(compra.monto_total)}, tarjeta terminada en {compra.transaccion.ultimos4}.
          {nueva && ` Te enviamos el comprobante a ${compra.correo}.`}
        </p>
      )}

      <div className="entradas">
        {compra.entradas.map((entrada, posicion) => (
          <article className={`entrada entrada--${claseEstado[entrada.estado]}`} key={entrada.codigo}>
            <div className="entrada__datos">
              <div className="entrada__banda" aria-hidden="true" />
              <h2>{compra.evento.nombre}</h2>
              <dl>
                <dt>Fecha</dt><dd>{fechaCorta(compra.evento.fecha_hora)}</dd>
                <dt>Lugar</dt><dd>{compra.evento.lugar}, {compra.evento.ciudad}</dd>
                <dt>Sector</dt><dd>{compra.sector}</dd>
                <dt>Entrada</dt><dd>{posicion + 1} de {compra.entradas.length}</dd>
                <dt>A nombre de</dt><dd>{compra.titular}</dd>
                {entrada.estado !== 'Válida' && <><dt>Estado</dt><dd>{entrada.estado}</dd></>}
              </dl>
            </div>
            <div className="entrada__codigo">
              <CodigoQR texto={entrada.codigo} />
              <span>{entrada.codigo}</span>
            </div>
          </article>
        ))}
      </div>

      <div className="acciones">
        <button type="button" className="btn" onClick={() => window.print()}>Imprimir entradas</button>
        <Link to="/mis-compras" className="btn btn--secundario">Ver mis compras</Link>
      </div>
    </main>
  );
}
