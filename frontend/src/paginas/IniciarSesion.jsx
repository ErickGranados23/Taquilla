import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSesion } from '../sesion.jsx';
import Campo from '../componentes/Campo.jsx';
import Acceso, { EnlaceAcceso } from './Acceso.jsx';

export default function IniciarSesion() {
  const { iniciarSesion } = useSesion();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    const formulario = new FormData(evento.currentTarget);
    setEnviando(true);
    setError('');
    try {
      await iniciarSesion(formulario.get('correo'), formulario.get('contrasena'));
      // Vuelve a la página que pidió la sesión, o a la cartelera
      navegar(ubicacion.state?.desde || '/', { replace: true });
    } catch (fallo) {
      setError(fallo.message);
      setEnviando(false);
    }
  }

  return (
    <Acceso
      titulo="Iniciá sesión"
      subtitulo="Entrá con tu correo para comprar y ver tus entradas."
      pie={<>¿Todavía no tenés cuenta? <EnlaceAcceso a="/crear-cuenta" texto="Creá una" /></>}
    >
      <form className="formulario" onSubmit={enviar} noValidate>
        {error && <p className="alerta alerta--error" role="alert">{error}</p>}
        <Campo etiqueta="Correo" nombre="correo" type="email" autoComplete="email" required />
        <Campo etiqueta="Contraseña" nombre="contrasena" type="password" autoComplete="current-password" required />
        <button className="btn btn--ancho" disabled={enviando}>{enviando ? 'Iniciando sesión...' : 'Iniciar sesión'}</button>
      </form>
    </Acceso>
  );
}
