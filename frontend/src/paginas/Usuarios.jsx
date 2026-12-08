import { useEffect, useState } from 'react';
import { llamarApi } from '../api.js';
import { useSesion } from '../sesion.jsx';

const roles = ['Cliente', 'Organizador', 'Administrador'];

const iniciales = (nombre) => nombre.split(' ').filter(Boolean).slice(0, 2).map((parte) => parte[0].toUpperCase()).join('');
const fecha = (valor) => new Date(valor).toLocaleDateString('es-CR', { timeZone: 'America/Costa_Rica', day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');

export default function Usuarios() {
  const { token, usuario: yo } = useSesion();
  const [usuarios, setUsuarios] = useState(null);
  const [texto, setTexto] = useState('');
  const [rol, setRol] = useState('');
  const [aviso, setAviso] = useState(null);

  function cargar() {
    const parametros = new URLSearchParams();
    if (texto.trim()) parametros.set('texto', texto.trim());
    if (rol) parametros.set('rol', rol);
    llamarApi(`/usuarios?${parametros}`, { token })
      .then((datos) => setUsuarios(datos.usuarios))
      .catch((fallo) => setAviso({ tipo: 'error', texto: fallo.message }));
  }

  // Busca al escribir, con una pequeña espera para no consultar en cada tecla
  useEffect(() => {
    const espera = setTimeout(cargar, 300);
    return () => clearTimeout(espera);
  }, [texto, rol]);

  async function guardar(usuario, cambios, mensaje) {
    setAviso(null);
    try {
      const { usuario: actualizado } = await llamarApi(`/usuarios/${usuario.id}`, { metodo: 'PATCH', datos: cambios, token });
      setUsuarios((lista) => lista.map((u) => (u.id === actualizado.id ? actualizado : u)));
      setAviso({ tipo: 'exito', texto: mensaje });
    } catch (fallo) {
      setAviso({ tipo: 'error', texto: fallo.message });
    }
  }

  return (
    <main className="contenedor panel">
      <div className="panel__titulo">
        <h1>Usuarios</h1>
        <div className="panel__filtros">
          <label htmlFor="buscar-usuario" className="solo-lector">Buscar usuario</label>
          <input id="buscar-usuario" className="entrada" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre o correo" />
          <label htmlFor="filtro-rol" className="solo-lector">Rol</label>
          <select id="filtro-rol" className="entrada" value={rol} onChange={(e) => setRol(e.target.value)}>
            <option value="">Todos los roles</option>
            {roles.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
      </div>

      {aviso && <p className={`alerta alerta--${aviso.tipo}`} role="status">{aviso.texto}</p>}

      <section className="hoja">
        {usuarios && usuarios.length === 0 && <p className="texto-suave hoja__vacio">No hay usuarios que coincidan con la búsqueda.</p>}
        {usuarios && usuarios.length > 0 && (
          <table className="tabla">
            <thead>
              <tr><th>Usuario</th><th>Rol</th><th>Registro</th><th>Estado</th><th><span className="solo-lector">Acción</span></th></tr>
            </thead>
            <tbody>
              {usuarios.map((u) => {
                const soyYo = u.id === yo.id;
                const bloqueado = u.estado === 'Bloqueado';
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="persona">
                        <span className="avatar avatar--suave" aria-hidden="true">{iniciales(u.nombre)}</span>
                        <div>{u.nombre}{soyYo && ' (vos)'}<small>{u.correo}</small></div>
                      </div>
                    </td>
                    <td>
                      <select
                        className="entrada entrada--chica"
                        aria-label={`Rol de ${u.nombre}`}
                        value={u.rol}
                        disabled={soyYo}
                        onChange={(e) => guardar(u, { rol: e.target.value }, `${u.nombre} ahora es ${e.target.value}.`)}
                      >
                        {roles.map((r) => <option key={r}>{r}</option>)}
                      </select>
                    </td>
                    <td>{fecha(u.fecha_registro)}</td>
                    <td><span className={`estado ${bloqueado ? 'estado--bloqueado' : 'estado--aprobada'}`}>{u.estado}</span></td>
                    <td className="tabla__accion">
                      {!soyYo && (
                        <button
                          type="button"
                          className="enlace"
                          onClick={() => guardar(u, { estado: bloqueado ? 'Activo' : 'Bloqueado' }, bloqueado ? `${u.nombre} ya puede iniciar sesión.` : `${u.nombre} quedó bloqueado.`)}
                        >
                          {bloqueado ? 'Activar' : 'Bloquear'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
