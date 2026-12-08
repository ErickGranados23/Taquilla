import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { llamarApi } from '../api.js';
import { useSesion } from '../sesion.jsx';
import { colones, fechaCorta } from '../formato.js';
import Afiche from '../componentes/Afiche.jsx';

// Estado que ve el cliente en el historial
function estadoCompra(compra) {
  if (compra.estado === 'Anulada') return { texto: 'Reembolsada', clase: 'reembolsada' };
  if (compra.usadas > 0) return { texto: 'Usada', clase: 'usada' };
  return { texto: 'Aprobada', clase: 'aprobada' };
}

export default function MisCompras() {
  const { token } = useSesion();
  const [compras, setCompras] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    llamarApi('/compras', { token }).then((datos) => setCompras(datos.compras)).catch((fallo) => setError(fallo.message));
  }, []);

  return (
    <main className="contenedor compras">
      <h1>Mis compras</h1>
      {error && <p className="alerta alerta--error" role="alert">{error}</p>}
      {compras && compras.length === 0 && (
        <div className="vacio">
          <h2>Todavía no tenés compras</h2>
          <p className="texto-suave">Cuando compres entradas, las vas a encontrar aquí.</p>
          <Link to="/" className="btn">Ver la cartelera</Link>
        </div>
      )}
      {compras?.map((compra) => {
        const estado = estadoCompra(compra);
        return (
          <article className="compra-fila" key={compra.id}>
            <Afiche evento={compra.evento} tamano="mini" conSubtitulo={false} />
            <div><h2>{compra.evento.nombre}</h2><span className="texto-suave">{compra.evento.lugar}, {compra.evento.ciudad}</span></div>
            <div><span className="texto-suave">Fecha del evento</span><br />{fechaCorta(compra.evento.fecha_hora)}</div>
            <div><span className="texto-suave">{compra.cantidad} {compra.cantidad === 1 ? 'entrada' : 'entradas'}, {compra.sector}</span><br /><b className="compra-fila__monto">{colones(compra.monto_total)}</b></div>
            <div><span className={`estado estado--${estado.clase}`}>{estado.texto}</span></div>
            <div className="compra-fila__acciones"><Link to={`/compras/${compra.id}`} className="enlace">Ver entradas</Link></div>
          </article>
        );
      })}
    </main>
  );
}
