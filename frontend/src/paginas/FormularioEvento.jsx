import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { llamarApi } from '../api.js';
import { useSesion } from '../sesion.jsx';
import Campo from '../componentes/Campo.jsx';
import Afiche from '../componentes/Afiche.jsx';

const formas = [['sol', 'Círculos'], ['ondas', 'Ondas'], ['telon', 'Telón'], ['cancha', 'Cancha'], ['pista', 'Pista'], ['volcan', 'Volcán']];
const sectorVacio = () => ({ clave: crypto.randomUUID(), tipo_sector_id: '', precio: '', aforo: '', ocupadas: 0 });

export default function FormularioEvento() {
  const { id } = useParams();
  const { token } = useSesion();
  const navegar = useNavigate();
  const [categorias, setCategorias] = useState([]);
  const [tiposSector, setTiposSector] = useState([]);
  const [datos, setDatos] = useState({ nombre: '', subtitulo: '', categoria_id: '', fecha: '', hora: '', lugar: '', ciudad: '', descripcion: '', forma: 'sol', estado: 'Borrador' });
  const [sectores, setSectores] = useState([sectorVacio()]);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    llamarApi('/catalogos/categorias', { token }).then((respuesta) => setCategorias(respuesta.registros)).catch(() => {});
    llamarApi('/catalogos/tipos-sector', { token }).then((respuesta) => setTiposSector(respuesta.registros)).catch(() => {});
    if (!id) return;
    llamarApi(`/organizador/eventos/${id}`, { token })
      .then(({ evento }) => {
        setDatos(evento);
        setSectores(evento.sectores.map((sector) => ({ ...sector, clave: sector.id })));
      })
      .catch((fallo) => setError(fallo.message));
  }, [id]);

  const cambiar = (campo) => (evento) => setDatos({ ...datos, [campo]: evento.target.value });
  const cambiarSector = (clave, campo, valor) => setSectores(sectores.map((s) => (s.clave === clave ? { ...s, [campo]: valor } : s)));

  async function guardar(publicar) {
    setGuardando(true);
    setErrores({});
    setError('');
    const cuerpo = {
      ...datos,
      publicar,
      sectores: sectores.map((s) => ({ id: s.id, tipo_sector_id: s.tipo_sector_id, precio: Number(s.precio), aforo: Number(s.aforo) })),
    };
    try {
      await llamarApi(id ? `/organizador/eventos/${id}` : '/organizador/eventos', { metodo: id ? 'PUT' : 'POST', datos: cuerpo, token });
      navegar('/organizador');
    } catch (fallo) {
      setErrores(fallo.errores);
      setError(fallo.message);
      setGuardando(false);
      window.scrollTo({ top: 0 });
    }
  }

  const categoria = categorias.find((c) => c.id === datos.categoria_id)?.nombre || 'Conciertos';
  const vistaPrevia = { nombre: datos.nombre || 'Nombre del evento', subtitulo: datos.subtitulo, forma: datos.forma, categoria };

  return (
    <main className="contenedor panel">
      <Link to="/organizador" className="volver volver--panel">Volver a mis eventos</Link>
      <div className="panel__titulo">
        <h1>{id ? 'Editar evento' : 'Nuevo evento'}</h1>
        <div className="panel__filtros">
          {!id && (
            <button type="button" className="btn btn--secundario" disabled={guardando} onClick={() => guardar(false)}>Guardar borrador</button>
          )}
          <button type="button" className="btn" disabled={guardando} onClick={() => guardar(!id)}>
            {id ? 'Guardar cambios' : 'Publicar evento'}
          </button>
        </div>
      </div>

      {error && <p className="alerta alerta--error" role="alert">{error}</p>}

      <section className="hoja hoja--formulario">
        <h2>Información del evento</h2>
        <div className="formulario-evento">
          <div className="formulario formulario--evento">
            <div className="formulario__completo"><Campo etiqueta="Nombre" nombre="nombre" value={datos.nombre} onChange={cambiar('nombre')} error={errores.nombre} /></div>
            <div className="formulario__completo"><Campo etiqueta="Subtítulo" nombre="subtitulo" value={datos.subtitulo} onChange={cambiar('subtitulo')} ayuda="Opcional. Por ejemplo, el nombre de la gira o del equipo visitante." /></div>
            <div className={`campo${errores.categoria_id ? ' campo--error' : ''}`}>
              <label htmlFor="categoria">Categoría</label>
              <select id="categoria" className="entrada entrada--alta" value={datos.categoria_id} onChange={cambiar('categoria_id')}>
                <option value="">Elegí una</option>
                {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
              {errores.categoria_id && <p className="campo__nota">{errores.categoria_id}</p>}
            </div>
            <div className="formulario__par">
              <Campo etiqueta="Fecha" nombre="fecha" type="date" value={datos.fecha} onChange={cambiar('fecha')} error={errores.fecha} />
              <Campo etiqueta="Hora" nombre="hora" type="time" value={datos.hora} onChange={cambiar('hora')} />
            </div>
            <Campo etiqueta="Lugar" nombre="lugar" value={datos.lugar} onChange={cambiar('lugar')} error={errores.lugar} />
            <Campo etiqueta="Ciudad" nombre="ciudad" value={datos.ciudad} onChange={cambiar('ciudad')} error={errores.ciudad} />
            <div className="campo formulario__completo">
              <label htmlFor="descripcion">Descripción</label>
              <textarea id="descripcion" className="entrada entrada--texto" rows="4" value={datos.descripcion} onChange={cambiar('descripcion')} />
            </div>
          </div>
          <div className="vista-previa">
            <span className="vista-previa__titulo">Afiche</span>
            <Afiche evento={vistaPrevia} />
            <div className="formas" role="radiogroup" aria-label="Forma del afiche">
              {formas.map(([valor, nombre]) => (
                <button type="button" key={valor} role="radio" aria-checked={datos.forma === valor} className={`chip${datos.forma === valor ? ' chip--activo' : ''}`} onClick={() => setDatos({ ...datos, forma: valor })}>{nombre}</button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="hoja hoja--formulario">
        <h2>Sectores, precios y aforo</h2>
        {errores.sectores && <p className="alerta alerta--error">{errores.sectores}</p>}
        <table className="tabla tabla--sectores">
          <thead><tr><th>Tipo de sector</th><th>Precio (₡)</th><th>Aforo</th><th><span className="solo-lector">Quitar</span></th></tr></thead>
          <tbody>
            {sectores.map((s) => (
              <tr key={s.clave}>
                <td>
                  <select className="entrada" aria-label="Tipo de sector" value={s.tipo_sector_id || ''} onChange={(e) => cambiarSector(s.clave, 'tipo_sector_id', e.target.value)}>
                    <option value="">Elegí un tipo</option>
                    {tiposSector.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                  </select>
                </td>
                <td><input className="entrada" aria-label="Precio" inputMode="numeric" value={s.precio} onChange={(e) => cambiarSector(s.clave, 'precio', e.target.value.replace(/\D/g, ''))} placeholder="10000" /></td>
                <td>
                  <input className="entrada" aria-label="Aforo" inputMode="numeric" value={s.aforo} onChange={(e) => cambiarSector(s.clave, 'aforo', e.target.value.replace(/\D/g, ''))} placeholder="200" />
                  {s.ocupadas > 0 && <small className="tabla__nota">{s.ocupadas} vendidas o apartadas</small>}
                </td>
                <td className="tabla__accion">
                  {sectores.length > 1 && s.ocupadas === 0 && (
                    <button type="button" className="enlace enlace--suave" onClick={() => setSectores(sectores.filter((x) => x.clave !== s.clave))}>Quitar</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="agregar-fila">
          {sectores.length < 10 && <button type="button" className="agregar" onClick={() => setSectores([...sectores, sectorVacio()])}>Agregar sector</button>}
          <span className="texto-suave">¿Falta un tipo? Agregalo en <Link to="/organizador/catalogos" className="enlace">Catálogos</Link>.</span>
        </div>
      </section>
    </main>
  );
}
