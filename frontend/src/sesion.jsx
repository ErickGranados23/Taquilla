import { createContext, useContext, useEffect, useState } from 'react';
import { llamarApi } from './api.js';

const ContextoSesion = createContext(null);
const CLAVE_TOKEN = 'taquilla_token';

// El navegador puede bloquear el almacenamiento local, por eso se protege cada uso
const leerToken = () => { try { return localStorage.getItem(CLAVE_TOKEN); } catch { return null; } };
const guardarToken = (token) => { try { token ? localStorage.setItem(CLAVE_TOKEN, token) : localStorage.removeItem(CLAVE_TOKEN); } catch { /* sin almacenamiento */ } };

export function ProveedorSesion({ children }) {
  const [token, setToken] = useState(leerToken);
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(Boolean(leerToken()));

  // Al abrir la página, recupera el usuario de la sesión guardada
  useEffect(() => {
    if (!token) return;
    llamarApi('/auth/mi-cuenta', { token })
      .then((datos) => setUsuario(datos.usuario))
      .catch(() => { guardarToken(null); setToken(null); })
      .finally(() => setCargando(false));
  }, []);

  function abrirSesion({ token: nuevoToken, usuario: nuevoUsuario }) {
    guardarToken(nuevoToken);
    setToken(nuevoToken);
    setUsuario(nuevoUsuario);
    return nuevoUsuario;
  }

  const iniciarSesion = (correo, contrasena) =>
    llamarApi('/auth/inicio-sesion', { metodo: 'POST', datos: { correo, contrasena } }).then(abrirSesion);

  const crearCuenta = (nombre, correo, contrasena) =>
    llamarApi('/auth/registro', { metodo: 'POST', datos: { nombre, correo, contrasena } }).then(abrirSesion);

  function cerrarSesion() {
    guardarToken(null);
    setToken(null);
    setUsuario(null);
  }

  return (
    <ContextoSesion.Provider value={{ token, usuario, cargando, iniciarSesion, crearCuenta, cerrarSesion }}>
      {children}
    </ContextoSesion.Provider>
  );
}

export const useSesion = () => useContext(ContextoSesion);
