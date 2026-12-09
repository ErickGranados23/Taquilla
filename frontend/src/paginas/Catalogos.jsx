import { useEffect, useState } from 'react';
import { llamarApi } from '../api.js';
import { useSesion } from '../sesion.jsx';

// Lista editable de un catálogo: agregar, renombrar y eliminar
function Catalogo({ ruta, titulo, descripcion, ejemplo, usoSingular, usoPlural }) {
  const { token } = useSesion();
  const [registros, setRegistros] = useState(null);
  const [nuevo, setNuevo] = useState('');
  const [editando, setEditando] = useState(null);
  const [aviso, setAviso] = useState(null);

  const cargar = () => llamarApi(`/catalogos/${ruta}`, { token })
    .then((datos) => setRegistros(datos.registros))
    .catch((fallo) => setAviso({ tipo: 'error', texto: fallo.message }));

  useEffect(() => { cargar(); }, []);

  async function ejecutar(accion, exito) {
    setAviso(null);
    try {
      await accion();
      setAviso({ tipo: 'exito', texto: exito });
      cargar();
      return true;
    } catch (fallo) {
      setAviso({ tipo: 'error', texto: fallo.message });
      return false;
    }
  }

  async function agregar(evento) {
    evento.preventDefault();
    const nombre = nuevo.trim();
    if (await ejecutar(() => llamarApi(`/catalogos/${ruta}`, { metodo: 'POST', datos: { nombre }, token }), `${nombre} se agregó.`)) setNuevo('');
  }

  async function guardar(evento) {
    evento.preventDefault();
    const nombre = editando.nombre.trim();
    if (await ejecutar(() => llamarApi(`/catalogos/${ruta}/${editando.id}`, { metodo: 'PUT', datos: { nombre }, token }), 'Cambio guardado.')) setEditando(null);
  }

  return (
    <section className="hoja hoja--formulario catalogo">
      <h2>{titulo}</h2>
      <p className="texto-suave catalogo__descripcion">{descripcion}</p>
      {aviso && <p className={`alerta alerta--${aviso.tipo}`} role="status">{aviso.texto}</p>}

      <form className="catalogo__agregar" onSubmit={agregar}>
        <label htmlFor={`nuevo-${ruta}`} className="solo-lector">Nombre</label>
        <input id={`nuevo-${ruta}`} className="entrada" value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder={ejemplo} maxLength={40} />
        <button className="btn btn--chico" disabled={nuevo.trim().length < 2}>Agregar</button>
      </form>

      <ul className="catalogo__lista">
        {registros?.map((registro) => (
          <li key={registro.id}>
            {editando?.id === registro.id ? (
              <form className="catalogo__editar" onSubmit={guardar}>
                <label htmlFor={`editar-${registro.id}`} className="solo-lector">Nuevo nombre</label>
                <input id={`editar-${registro.id}`} className="entrada entrada--chica" value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} maxLength={40} autoFocus />
                <button className="enlace">Guardar</button>
                <button type="button" className="enlace enlace--suave" onClick={() => setEditando(null)}>Cancelar</button>
              </form>
            ) : (
              <>
                <span className="catalogo__nombre">{registro.nombre}</span>
                <span className="texto-suave catalogo__usos">{registro.usos === 0 ? 'Sin usar' : `${registro.usos} ${registro.usos === 1 ? usoSingular : usoPlural}`}</span>
                <span className="catalogo__acciones">
                  <button type="button" className="enlace" onClick={() => setEditando({ id: registro.id, nombre: registro.nombre })}>Editar</button>
                  {registro.usos === 0 && (
                    <button type="button" className="enlace enlace--peligro" onClick={() => ejecutar(() => llamarApi(`/catalogos/${ruta}/${registro.id}`, { metodo: 'DELETE', token }), `${registro.nombre} se eliminó.`)}>Eliminar</button>
                  )}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Catalogos() {
  return (
    <main className="contenedor panel">
      <div className="panel__titulo"><h1>Catálogos</h1></div>
      <div className="catalogos">
        <Catalogo ruta="categorias" titulo="Categorías de evento" descripcion="Los tipos de evento que aparecen en la cartelera y en sus filtros." ejemplo="Por ejemplo, Conferencias" usoSingular="evento" usoPlural="eventos" />
        <Catalogo ruta="tipos-sector" titulo="Tipos de sector" descripcion="Los sectores o tipos de asiento que se eligen al crear un evento." ejemplo="Por ejemplo, Palco VIP" usoSingular="sector" usoPlural="sectores" />
      </div>
    </main>
  );
}
