const express = require('express');
const bcrypt = require('bcryptjs');
const { obtenerBaseDeDatos } = require('../conexion');
const { crearToken, requiereSesion } = require('../sesion');
const { registrarAuditoria } = require('../auditoria');

const rutas = express.Router();
const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Datos del usuario que se pueden enviar al navegador
const datosPublicos = (usuario) => ({ id: usuario._id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol });

let indiceCreado = false;
async function coleccionUsuarios() {
  const baseDeDatos = await obtenerBaseDeDatos();
  const usuarios = baseDeDatos.collection('usuarios');
  if (!indiceCreado) {
    // Impide dos cuentas con el mismo correo
    await usuarios.createIndex({ correo: 1 }, { unique: true });
    indiceCreado = true;
  }
  return usuarios;
}

// RF-01: registro de una cuenta nueva con rol de cliente
rutas.post('/registro', async (peticion, respuesta) => {
  const nombre = String(peticion.body.nombre || '').trim();
  const correo = String(peticion.body.correo || '').trim().toLowerCase();
  const contrasena = String(peticion.body.contrasena || '');

  const errores = {};
  if (nombre.length < 2 || nombre.length > 80) errores.nombre = 'Escribí tu nombre completo.';
  if (!FORMATO_CORREO.test(correo)) errores.correo = 'Escribí un correo válido, como nombre@correo.com.';
  if (contrasena.length < 8 || !/[a-zA-Z]/.test(contrasena) || !/\d/.test(contrasena)) {
    errores.contrasena = 'La contraseña necesita al menos 8 caracteres, con letras y números.';
  }
  if (Object.keys(errores).length) return respuesta.status(400).json({ mensaje: 'Revisá los datos marcados.', errores });

  const usuarios = await coleccionUsuarios();
  const usuario = {
    nombre,
    correo,
    contrasena_hash: await bcrypt.hash(contrasena, 10),
    rol: 'Cliente',
    estado: 'Activo',
    fecha_registro: new Date(),
  };

  try {
    const resultado = await usuarios.insertOne(usuario);
    usuario._id = resultado.insertedId;
  } catch (error) {
    if (error.code === 11000) return respuesta.status(409).json({ mensaje: 'Ya existe una cuenta con este correo.', errores: { correo: 'Ya existe una cuenta con este correo.' } });
    throw error;
  }

  respuesta.status(201).json({ token: crearToken(usuario), usuario: datosPublicos(usuario) });
});

// RF-01: inicio de sesión con correo y contraseña
rutas.post('/inicio-sesion', async (peticion, respuesta) => {
  const correo = String(peticion.body.correo || '').trim().toLowerCase();
  const contrasena = String(peticion.body.contrasena || '');

  const usuarios = await coleccionUsuarios();
  const usuario = await usuarios.findOne({ correo });
  const coincide = usuario && (await bcrypt.compare(contrasena, usuario.contrasena_hash));
  if (!coincide) return respuesta.status(401).json({ mensaje: 'Correo o contraseña incorrectos.' });
  if (usuario.estado === 'Bloqueado') return respuesta.status(403).json({ mensaje: 'Tu cuenta está bloqueada. Contactá al administrador.' });

  if (usuario.rol === 'Administrador') await registrarAuditoria(usuario._id, 'Acceso de administrador', usuario.correo);

  respuesta.json({ token: crearToken(usuario), usuario: datosPublicos(usuario) });
});

// Devuelve los datos del usuario de la sesión actual
rutas.get('/mi-cuenta', requiereSesion, (peticion, respuesta) => {
  respuesta.json({ usuario: datosPublicos(peticion.usuario) });
});

module.exports = rutas;
