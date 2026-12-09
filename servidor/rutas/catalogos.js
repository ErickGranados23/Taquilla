const express = require('express');
const { ObjectId } = require('mongodb');
const { obtenerBaseDeDatos } = require('../conexion');
const { requiereSesion, requiereRol } = require('../sesion');
const { registrarAuditoria } = require('../auditoria');
const { asegurarDatosPrueba } = require('../datosPrueba');
const { asegurarTiposSector } = require('../catalogos');

const rutas = express.Router();
rutas.use(requiereSesion, requiereRol('Organizador'));

// Cada catálogo: su colección, el campo que lo usa y la colección donde se usa
const CATALOGOS = {
  categorias: { coleccion: 'categorias', usadoEn: 'eventos', campo: 'categoria_id', singular: 'categoría', repetido: 'Ya existe una categoría con ese nombre.', enUso: (n) => (n === 1 ? 'No se puede eliminar: la usa 1 evento.' : `No se puede eliminar: la usan ${n} eventos.`) },
  'tipos-sector': { coleccion: 'tipos_sector', usadoEn: 'sectores', campo: 'tipo_sector_id', singular: 'tipo de sector', repetido: 'Ya existe un tipo de sector con ese nombre.', enUso: (n) => (n === 1 ? 'No se puede eliminar: lo usa 1 sector.' : `No se puede eliminar: lo usan ${n} sectores.`) },
};

const escaparTexto = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Revisa el catálogo pedido y prepara la base de datos con sus datos iniciales
async function prepararCatalogo(peticion, respuesta, siguiente) {
  peticion.catalogo = CATALOGOS[peticion.params.catalogo];
  if (!peticion.catalogo) return respuesta.status(404).json({ mensaje: 'Este catálogo no existe.' });
  const baseDeDatos = await obtenerBaseDeDatos();
  await asegurarDatosPrueba(baseDeDatos);
  await asegurarTiposSector();
  peticion.baseDeDatos = baseDeDatos;
  siguiente();
}

function validarNombre(peticion) {
  const nombre = String(peticion.body.nombre || '').trim().slice(0, 40);
  return nombre.length >= 2 ? nombre : null;
}

// Busca otro registro del catálogo con el mismo nombre, sin importar mayúsculas
const nombreRepetido = (coleccion, nombre, excepto) => coleccion.findOne({
  nombre: new RegExp(`^${escaparTexto(nombre)}$`, 'i'),
  ...(excepto && { _id: { $ne: excepto } }),
});

// Lista del catálogo con cuántos eventos o sectores usan cada registro
rutas.get('/:catalogo', prepararCatalogo, async (peticion, respuesta) => {
  const { coleccion, usadoEn, campo } = peticion.catalogo;
  const registros = await peticion.baseDeDatos.collection(coleccion).aggregate([
    { $sort: { nombre: 1 } },
    { $lookup: { from: usadoEn, localField: '_id', foreignField: campo, as: 'usos' } },
    { $project: { nombre: 1, usos: { $size: '$usos' } } },
  ]).toArray();
  respuesta.json({ registros: registros.map((r) => ({ id: r._id, nombre: r.nombre, usos: r.usos })) });
});

rutas.post('/:catalogo', prepararCatalogo, async (peticion, respuesta) => {
  const { coleccion, singular, repetido } = peticion.catalogo;
  const nombre = validarNombre(peticion);
  if (!nombre) return respuesta.status(400).json({ mensaje: 'El nombre necesita al menos 2 caracteres.' });
  const registros = peticion.baseDeDatos.collection(coleccion);
  if (await nombreRepetido(registros, nombre)) return respuesta.status(409).json({ mensaje: repetido });

  const { insertedId } = await registros.insertOne({ nombre });
  await registrarAuditoria(peticion.usuario._id, `Creación de ${singular}`, nombre);
  respuesta.status(201).json({ registro: { id: insertedId, nombre, usos: 0 } });
});

// Cambia el nombre; en los sectores se actualiza también el nombre guardado
rutas.put('/:catalogo/:id', prepararCatalogo, async (peticion, respuesta) => {
  const { coleccion, usadoEn, campo, singular, repetido } = peticion.catalogo;
  if (!ObjectId.isValid(peticion.params.id)) return respuesta.status(404).json({ mensaje: 'Este registro no existe.' });
  const id = new ObjectId(peticion.params.id);
  const nombre = validarNombre(peticion);
  if (!nombre) return respuesta.status(400).json({ mensaje: 'El nombre necesita al menos 2 caracteres.' });

  const registros = peticion.baseDeDatos.collection(coleccion);
  if (await nombreRepetido(registros, nombre, id)) return respuesta.status(409).json({ mensaje: repetido });
  const resultado = await registros.updateOne({ _id: id }, { $set: { nombre } });
  if (!resultado.matchedCount) return respuesta.status(404).json({ mensaje: 'Este registro no existe.' });
  if (usadoEn === 'sectores') await peticion.baseDeDatos.collection('sectores').updateMany({ [campo]: id }, { $set: { nombre } });

  await registrarAuditoria(peticion.usuario._id, `Edición de ${singular}`, nombre);
  respuesta.json({ mensaje: 'Cambio guardado.' });
});

// Solo se elimina si ningún evento o sector lo está usando
rutas.delete('/:catalogo/:id', prepararCatalogo, async (peticion, respuesta) => {
  const { coleccion, usadoEn, campo, singular, enUso } = peticion.catalogo;
  if (!ObjectId.isValid(peticion.params.id)) return respuesta.status(404).json({ mensaje: 'Este registro no existe.' });
  const id = new ObjectId(peticion.params.id);

  const usos = await peticion.baseDeDatos.collection(usadoEn).countDocuments({ [campo]: id });
  if (usos > 0) return respuesta.status(409).json({ mensaje: enUso(usos) });

  const registro = await peticion.baseDeDatos.collection(coleccion).findOneAndDelete({ _id: id });
  if (!registro) return respuesta.status(404).json({ mensaje: 'Este registro no existe.' });
  await registrarAuditoria(peticion.usuario._id, `Eliminación de ${singular}`, registro.nombre);
  respuesta.json({ mensaje: `${registro.nombre} se eliminó.` });
});

module.exports = rutas;
