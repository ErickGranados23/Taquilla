import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { llamarApi } from '../api.js';
import { colones, fechaCorta } from '../formato.js';
import Afiche from '../componentes/Afiche.jsx';

// Este mes y los dos siguientes, para el filtro de fecha
function mesesProximos() {
  const hoy = new Date();
  return [0, 1, 2].map((suma) => {
    const fecha = new Date(hoy.getFullYear(), hoy.getMonth() + suma, 1);
    const valor = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
    const nombre = fecha.toLocaleDateString('es-CR', { month: 'long', year: 'numeric' });
    return { valor, nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1) };
  });
}

export default function Cartelera() {
  const [parametros, setParametros] = useSearchParams();
  const [filtros, setFiltros] = useState({ categorias: [], ciudades: [] });
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const [texto, setTexto] = useState(parametros.get('texto') || '');

  useEffect(() => {
    llamarApi('/eventos/filtros').then(setFiltros).catch(() => {});
  }, []);

  useEffect(() => {
    setError('');
    llamarApi(`/eventos?${parametros.toString()}`)
      .then(setResultado)
      .catch((fallo) => setError(fallo.message));
  }, [parametros]);

  // Cambia un filtro y vuelve a la primera página
  function cambiar(nombre, valor) {
    const nuevos = new URLSearchParams(parametros);
    if (valor) nuevos.set(nombre, valor); else nuevos.delete(nombre);
    nuevos.delete('pagina');
    setParametros(nuevos);
  }

  function buscar(evento) {
    evento.preventDefault();
    cambiar('texto', texto.trim());
  }

  const categoriaActual = parametros.get('categoria') || '';
  const pagina = Number(parametros.get('pagina') || 1);

  return (
    <main className="contenedor">
      <section className="buscador">
        <h1>Encontrá tu próximo evento</h1>
        <form className="filtros" onSubmit={buscar} role="search">
          <div className="campo filtros__buscar">
            <label htmlFor="texto" className="solo-lector">Buscar</label>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6A6D85" strokeWidth="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <input id="texto" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscá por artista, obra o lugar" />
          </div>
          <div className="campo">
            <label htmlFor="mes">Fecha</label>
            <select id="mes" value={parametros.get('mes') || ''} onChange={(e) => cambiar('mes', e.target.value)}>
              <option value="">Todas las fechas</option>
              {mesesProximos().map((mes) => <option key={mes.valor} value={mes.valor}>{mes.nombre}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="ciudad">Ciudad</label>
            <select id="ciudad" value={parametros.get('ciudad') || ''} onChange={(e) => cambiar('ciudad', e.target.value)}>
              <option value="">Todo el país</option>
              {filtros.ciudades.map((ciudad) => <option key={ciudad}>{ciudad}</option>)}
            </select>
          </div>
          <button className="btn btn--oscuro">Buscar</button>
        </form>
      </section>

      <div className="resumen">
        <div className="chips">
          <button type="button" className={`chip${categoriaActual ? '' : ' chip--activo'}`} onClick={() => cambiar('categoria', '')}>Todo</button>
          {filtros.categorias.map((categoria) => (
            <button type="button" key={categoria.id} className={`chip${categoriaActual === categoria.id ? ' chip--activo' : ''}`} onClick={() => cambiar('categoria', categoria.id)}>
              {categoria.nombre}
            </button>
          ))}
        </div>
        {resultado && <span className="texto-suave">{resultado.total === 1 ? '1 evento' : `${resultado.total} eventos`}</span>}
      </div>

      {error && <p className="alerta alerta--error" role="alert">{error}</p>}

      {resultado && resultado.eventos.length === 0 && (
        <div className="vacio">
          <h2>No encontramos eventos con esos filtros</h2>
          <p className="texto-suave">Probá con otra fecha, ciudad o categoría.</p>
          <button type="button" className="btn btn--secundario" onClick={() => { setTexto(''); setParametros({}); }}>Ver todos los eventos</button>
        </div>
      )}

      <div className="rejilla">
        {resultado?.eventos.map((evento) => (
          <Link to={`/eventos/${evento.id}`} className="tarjeta" key={evento.id}>
            <Afiche evento={evento} />
            <h3>{evento.nombre}</h3>
            <p className="tarjeta__datos">{fechaCorta(evento.fecha_hora)}<br />{evento.lugar}, {evento.ciudad}</p>
            {evento.agotado
              ? <span className="talon talon--agotado">Agotado</span>
              : <span className="talon">desde <b>{colones(evento.precio_desde)}</b></span>}
          </Link>
        ))}
      </div>

      {resultado && resultado.paginas > 1 && (
        <nav className="paginacion" aria-label="Páginas">
          <button type="button" className="btn btn--secundario btn--chico" disabled={pagina <= 1} onClick={() => setParametros((p) => { p.set('pagina', pagina - 1); return p; })}>Anterior</button>
          <span>Página {pagina} de {resultado.paginas}</span>
          <button type="button" className="btn btn--secundario btn--chico" disabled={pagina >= resultado.paginas} onClick={() => setParametros((p) => { p.set('pagina', pagina + 1); return p; })}>Siguiente</button>
        </nav>
      )}
    </main>
  );
}
