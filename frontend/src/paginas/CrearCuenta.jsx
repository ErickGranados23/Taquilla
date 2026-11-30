import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSesion } from '../sesion.jsx';
import Campo from '../componentes/Campo.jsx';
import Acceso, { EnlaceAcceso } from './Acceso.jsx';

export default function CrearCuenta() {
  const { crearCuenta } = useSesion();
  const navegar = useNavigate();
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    const formulario = new FormData(evento.currentTarget);
    const contrasena = formulario.get('contrasena');

    // La confirmación se revisa aquí; lo demás lo valida la API
    if (contrasena !== formulario.get('confirmacion')) {
      setErrores({ confirmacion: 'Las contraseñas no coinciden.' });
      return;
    }

    setEnviando(true);
    setErrores({});
    setError('');
    try {
      await crearCuenta(formulario.get('nombre'), formulario.get('correo'), contrasena);
      navegar('/', { replace: true });
    } catch (fallo) {
      setErrores(fallo.errores);
      if (!Object.keys(fallo.errores).length) setError(fallo.message);
      setEnviando(false);
    }
  }

  return (
    <Acceso
      titulo="Creá tu cuenta"
      subtitulo="Con tu cuenta podés comprar entradas y verlas cuando quieras."
      pie={<>¿Ya tenés cuenta? <EnlaceAcceso a="/iniciar-sesion" texto="Iniciá sesión" /></>}
    >
      <form className="formulario" onSubmit={enviar} noValidate>
        {error && <p className="alerta alerta--error" role="alert">{error}</p>}
        <Campo etiqueta="Nombre completo" nombre="nombre" autoComplete="name" error={errores.nombre} required />
        <Campo etiqueta="Correo" nombre="correo" type="email" autoComplete="email" error={errores.correo} required />
        <Campo etiqueta="Contraseña" nombre="contrasena" type="password" autoComplete="new-password" error={errores.contrasena} ayuda="Al menos 8 caracteres, con letras y números." required />
        <Campo etiqueta="Confirmá la contraseña" nombre="confirmacion" type="password" autoComplete="new-password" error={errores.confirmacion} required />
        <button className="btn btn--ancho" disabled={enviando}>{enviando ? 'Creando cuenta...' : 'Crear cuenta'}</button>
      </form>
    </Acceso>
  );
}
