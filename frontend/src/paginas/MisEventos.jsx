import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { llamarApi } from '../api.js';
import { useSesion } from '../sesion.jsx';
import { fechaCorta } from '../formato.js';
import Afiche from '../componentes/Afiche.jsx';

const claseEstado = { Publicado: 'aprobada', Borrador: 'usada', Cancelado: 'bloqueado' };

export default function MisEventos() {
  const { token } = useSesion();
  const [eventos, setEventos] = useState(null);
  const [aviso, setAviso] = useState(null);

  const cargar = () => llamarApi('/organizador/eventos', { token })
    .then((datos) => setEventos(datos.eventos))
    .catch((fallo) => setAviso({ tipo: 'error', texto: fallo.message }));

  useEffect(() => { cargar(); }, []);

  async function accion(evento, tipo) {
    if (tipo === 'cancelar' && !window.confirm(`¿Cancelar ${evento.nombre}? Las entradas dejan de venderse y no se puede deshacer.`)) return;
    setAviso(null);
    try {
      const { mensaje } = await llamarApi(`/organizador/eventos/${evento.id}/${tipo}`, { metodo: 'POST', token });
      setAviso({ tipo: 'exito', texto: mensaje });
      cargar();
    } catch (fallo) {
      setAviso({ tipo: 'error', texto: fallo.message });
    }
  }

  return (
    <main className="contenedor panel">
      <div className="panel__titulo">
        <h1>Mis eventos</h1>
        <Link to="/organizador/nuevo" className="btn">Nuevo evento</Link>
      </div>

      {aviso && <p className={`alerta alerta--${aviso.tipo}`} role="status">{aviso.texto}</p>}

      {eventos && eventos.length === 0 && (
        <div className="vacio">
          <h2>Todavía no tenés eventos</h2>
          <p className="texto-suave">Creá tu primer evento con sus sectores, precios y aforo.</p>
          <Link to="/organizador/nuevo" className="btn">Nuevo evento</Link>
        </div>
      )}

      {eventos?.map((evento) => (
        <article className="compra-fila compra-fila--organizador" key={evento.id}>
          <Afiche evento={evento} tamano="mini" conSubtitulo={false} />
          <div><h2>{evento.nombre}</h2><span className="texto-suave">{evento.lugar}, {evento.ciudad}</span></div>
          <div><span className="texto-suave">Fecha</span><br />{fechaCorta(evento.fecha_hora)}</div>
          <div><span className="texto-suave">Vendidas</span><br /><b>{evento.vendidas.toLocaleString('es-CR')}</b> de {evento.aforo.toLocaleString('es-CR')}</div>
          <div><span className={`estado estado--${claseEstado[evento.estado]}`}>{evento.estado}</span></div>
          <div className="compra-fila__acciones acciones-evento">
            {evento.estado !== 'Cancelado' && <Link to={`/organizador/eventos/${evento.id}`} className="enlace">Editar</Link>}
            {evento.estado === 'Publicado' && <Link to={`/eventos/${evento.id}`} className="enlace">Ver</Link>}
            {evento.estado === 'Borrador' && <button type="button" className="enlace" onClick={() => accion(evento, 'publicar')}>Publicar</button>}
            {evento.estado !== 'Cancelado' && <button type="button" className="enlace enlace--peligro" onClick={() => accion(evento, 'cancelar')}>Cancelar</button>}
          </div>
        </article>
      ))}
    </main>
  );
}
