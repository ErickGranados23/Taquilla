const express = require('express');
const { ObjectId } = require('mongodb');
const { obtenerBaseDeDatos } = require('../conexion');
const { requiereSesion, requiereRol } = require('../sesion');
const { registrarAuditoria } = require('../auditoria');

const rutas = express.Router();
const soloAdministradores = [requiereSesion, requiereRol('Administrador')];

const ROLES = ['Cliente', 'Organizador', 'Administrador'];
const ESTADOS = ['Activo', 'Bloqueado'];

const escaparTexto = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const usuarioPublico = (usuario) => ({
  id: usuario._id,
  nombre: usuario.nombre,
  correo: usuario.correo,
  rol: usuario.rol,
  estado: usuario.estado,
  fecha_registro: usuario.fecha_registro,
});

// RF-15: lista de usuarios con búsqueda por nombre o correo y filtro por rol
rutas.get('/', soloAdministradores, async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  const filtro = {};
  const texto = String(peticion.query.texto || '').trim().slice(0, 60);
  if (texto) {
    const patron = new RegExp(escaparTexto(texto), 'i');
    filtro.$or = [{ nombre: patron }, { correo: patron }];
  }
  if (ROLES.includes(peticion.query.rol)) filtro.rol = peticion.query.rol;

  const usuarios = await baseDeDatos.collection('usuarios')
    .find(filtro, { projection: { contrasena_hash: 0 } })
    .sort({ fecha_registro: -1 })
    .limit(200)
    .toArray();
  respuesta.json({ usuarios: usuarios.map(usuarioPublico) });
});

// RF-15: cambia el rol o el estado de un usuario
rutas.patch('/:id', soloAdministradores, async (peticion, respuesta) => {
  if (!ObjectId.isValid(peticion.params.id)) return respuesta.status(404).json({ mensaje: 'Este usuario no existe.' });
  const id = new ObjectId(peticion.params.id);
  if (id.equals(peticion.usuario._id)) {
    return respuesta.status(400).json({ mensaje: 'No podés cambiar tu propio rol ni bloquear tu propia cuenta.' });
  }

  const { rol, estado } = peticion.body;
  const cambios = {};
  if (rol !== undefined) {
    if (!ROLES.includes(rol)) return respuesta.status(400).json({ mensaje: 'Ese rol no existe.' });
    cambios.rol = rol;
  }
  if (estado !== undefined) {
    if (!ESTADOS.includes(estado)) return respuesta.status(400).json({ mensaje: 'Ese estado no existe.' });
    cambios.estado = estado;
  }
  if (!Object.keys(cambios).length) return respuesta.status(400).json({ mensaje: 'No hay cambios para guardar.' });

  const baseDeDatos = await obtenerBaseDeDatos();
  const usuario = await baseDeDatos.collection('usuarios').findOneAndUpdate(
    { _id: id },
    { $set: cambios },
    { returnDocument: 'after', projection: { contrasena_hash: 0 } },
  );
  if (!usuario) return respuesta.status(404).json({ mensaje: 'Este usuario no existe.' });

  if (cambios.rol) await registrarAuditoria(peticion.usuario._id, 'Cambio de rol', `${usuario.correo} ahora es ${cambios.rol}`);
  if (cambios.estado) await registrarAuditoria(peticion.usuario._id, cambios.estado === 'Bloqueado' ? 'Bloqueo de usuario' : 'Activación de usuario', usuario.correo);

  respuesta.json({ usuario: usuarioPublico(usuario) });
});

module.exports = rutas;
