const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongodb');
const { obtenerBaseDeDatos } = require('./conexion');

const DURACION_SESION = '8h';

function obtenerSecreto() {
  if (!process.env.JWT_SECRETO) throw new Error('Falta la variable JWT_SECRETO');
  return process.env.JWT_SECRETO;
}

function crearToken(usuario) {
  return jwt.sign({ id: usuario._id.toString(), rol: usuario.rol }, obtenerSecreto(), { expiresIn: DURACION_SESION });
}

// Exige un token válido y una cuenta activa; deja el usuario en peticion.usuario
async function requiereSesion(peticion, respuesta, siguiente) {
  const encabezado = peticion.headers.authorization || '';
  const token = encabezado.startsWith('Bearer ') ? encabezado.slice(7) : null;
  if (!token) return respuesta.status(401).json({ mensaje: 'Iniciá sesión para continuar.' });

  try {
    const datos = jwt.verify(token, obtenerSecreto());
    const baseDeDatos = await obtenerBaseDeDatos();
    const usuario = await baseDeDatos.collection('usuarios').findOne(
      { _id: new ObjectId(datos.id) },
      { projection: { contrasena_hash: 0 } },
    );
    if (!usuario) return respuesta.status(401).json({ mensaje: 'Tu sesión ya no es válida. Iniciá sesión de nuevo.' });
    if (usuario.estado === 'Bloqueado') return respuesta.status(403).json({ mensaje: 'Tu cuenta está bloqueada. Contactá al administrador.' });
    peticion.usuario = usuario;
    siguiente();
  } catch {
    respuesta.status(401).json({ mensaje: 'Tu sesión venció. Iniciá sesión de nuevo.' });
  }
}

// Permite el paso solo a los roles indicados (RNF-02)
function requiereRol(...roles) {
  return (peticion, respuesta, siguiente) => {
    if (!roles.includes(peticion.usuario.rol)) return respuesta.status(403).json({ mensaje: 'No tenés permiso para hacer esto.' });
    siguiente();
  };
}

module.exports = { crearToken, requiereSesion, requiereRol };
