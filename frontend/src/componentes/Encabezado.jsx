import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useSesion } from '../sesion.jsx';

// Iniciales del nombre para el círculo del usuario
const iniciales = (nombre) => nombre.split(' ').filter(Boolean).slice(0, 2).map((parte) => parte[0].toUpperCase()).join('');

export default function Encabezado() {
  const { usuario, cerrarSesion } = useSesion();
  const navegar = useNavigate();

  function salir() {
    cerrarSesion();
    navegar('/');
  }

  return (
    <header className="barra">
      <div className="contenedor barra__fila">
        <Link to="/" className="marca"><i aria-hidden="true" />taquilla</Link>
        <nav className={`nav ${usuario?.rol === 'Organizador' ? 'nav--larga' : ''}`}>
          {(!usuario || usuario.rol === 'Cliente') && <NavLink to="/" end className="nav__cartelera">Cartelera</NavLink>}
          {usuario?.rol === 'Cliente' && <NavLink to="/mis-compras">Mis compras</NavLink>}
          {usuario?.rol === 'Administrador' && <NavLink to="/admin/usuarios">Usuarios</NavLink>}
          {usuario?.rol === 'Organizador' && (
            <>
              <NavLink to="/organizador" end>Mis eventos</NavLink>
              <NavLink to="/organizador/catalogos">Catálogos</NavLink>
              <NavLink to="/organizador/validar">Validar</NavLink>
            </>
          )}
        </nav>
        <div className="usuario">
          {usuario ? (
            <>
              <span className="usuario__nombre">Hola, {usuario.nombre.split(' ')[0]}</span>
              <span className="avatar" aria-hidden="true">{iniciales(usuario.nombre)}</span>
              <button type="button" className="enlace-barra" onClick={salir}>Cerrar sesión</button>
            </>
          ) : (
            <>
              <Link to="/iniciar-sesion" className="enlace-barra">Iniciar sesión</Link>
              <Link to="/crear-cuenta" className="btn btn--chico">Crear cuenta</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
