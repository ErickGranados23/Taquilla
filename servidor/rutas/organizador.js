const express = require('express');
const { ObjectId } = require('mongodb');
const { obtenerBaseDeDatos } = require('../conexion');
const { requiereSesion, requiereRol } = require('../sesion');
const { registrarAuditoria } = require('../auditoria');
const { asegurarTiposSector } = require('../catalogos');

const rutas = express.Router();
rutas.use(requiereSesion, requiereRol('Organizador'));
rutas.use(async (peticion, respuesta, siguiente) => {
  await asegurarTiposSector();
  siguiente();
});

const FORMAS = ['sol', 'telon', 'cancha', 'ondas', 'volcan', 'pista'];
const MAXIMO_SECTORES = 10;

const texto = (valor, maximo) => String(valor ?? '').trim().slice(0, maximo);

// Revisa los datos del formulario y devuelve el evento limpio o los errores por campo
async function validarEvento(baseDeDatos, cuerpo) {
  const errores = {};
  const evento = {
    nombre: texto(cuerpo.nombre, 80),
    subtitulo: texto(cuerpo.subtitulo, 80),
    descripcion: texto(cuerpo.descripcion, 1000),
    lugar: texto(cuerpo.lugar, 80),
    ciudad: texto(cuerpo.ciudad, 60),
    forma: FORMAS.includes(cuerpo.forma) ? cuerpo.forma : 'sol',
  };

  if (evento.nombre.length < 3) errores.nombre = 'Escribí el nombre del evento.';
  if (!evento.lugar) errores.lugar = 'Escribí el lugar.';
  if (!evento.ciudad) errores.ciudad = 'Escribí la ciudad.';

  if (!ObjectId.isValid(cuerpo.categoria_id) || !(await baseDeDatos.collection('categorias').findOne({ _id: new ObjectId(String(cuerpo.categoria_id)) }))) {
    errores.categoria_id = 'Elegí una categoría.';
  } else {
    evento.categoria_id = new ObjectId(String(cuerpo.categoria_id));
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(cuerpo.fecha || '') || !/^\d{2}:\d{2}$/.test(cuerpo.hora || '')) {
    errores.fecha = 'Elegí la fecha y la hora.';
  } else {
    evento.fecha_hora = new Date(`${cuerpo.fecha}T${cuerpo.hora}:00-06:00`);
    if (Number.isNaN(evento.fecha_hora.getTime())) errores.fecha = 'La fecha no es válida.';
    else if (evento.fecha_hora <= new Date()) errores.fecha = 'La fecha del evento ya pasó.';
  }

  // Cada sector se elige del catálogo de tipos de sector; su nombre sale de ahí
  const sectores = Array.isArray(cuerpo.sectores) ? cuerpo.sectores.slice(0, MAXIMO_SECTORES) : [];
  const idsTipos = sectores.filter((s) => ObjectId.isValid(s.tipo_sector_id)).map((s) => new ObjectId(String(s.tipo_sector_id)));
  const tipos = await baseDeDatos.collection('tipos_sector').find({ _id: { $in: idsTipos } }).toArray();
  const usados = new Set();
  evento.sectores = sectores.map((sector) => {
    const tipo = tipos.find((t) => String(t._id) === String(sector.tipo_sector_id));
    return {
      id: ObjectId.isValid(sector.id) ? String(sector.id) : null,
      tipo_sector_id: tipo ? tipo._id : null,
      nombre: tipo ? tipo.nombre : '',
      precio: Number(sector.precio),
      aforo: Number(sector.aforo),
    };
  });
  if (!evento.sectores.length) errores.sectores = 'Agregá al menos un sector.';
  for (const sector of evento.sectores) {
    if (!sector.tipo_sector_id) errores.sectores = 'Elegí el tipo de cada sector.';
    else if (usados.has(String(sector.tipo_sector_id))) errores.sectores = `El sector "${sector.nombre}" está repetido.`;
    else if (!Number.isInteger(sector.precio) || sector.precio <= 0) errores.sectores = `El precio de "${sector.nombre}" debe ser mayor a cero.`;
    else if (!Number.isInteger(sector.aforo) || sector.aforo <= 0) errores.sectores = `El aforo de "${sector.nombre}" debe ser mayor a cero.`;
    if (sector.tipo_sector_id) usados.add(String(sector.tipo_sector_id));
  }

  return { evento, errores };
}

// Busca un evento solo si pertenece al organizador de la sesión
async function eventoPropio(baseDeDatos, id, organizadorId) {
  if (!ObjectId.isValid(id)) return null;
  return baseDeDatos.collection('eventos').findOne({ _id: new ObjectId(id), organizador_id: organizadorId });
}

// Lista de eventos del organizador con entradas vendidas y aforo total
rutas.get('/eventos', async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  const eventos = await baseDeDatos.collection('eventos').aggregate([
    { $match: { organizador_id: peticion.usuario._id } },
    { $sort: { fecha_hora: 1 } },
    { $lookup: { from: 'categorias', localField: 'categoria_id', foreignField: '_id', as: 'categoria' } },
    { $unwind: '$categoria' },
    { $lookup: { from: 'sectores', localField: '_id', foreignField: 'evento_id', as: 'sectores' } },
    { $lookup: { from: 'reservas', let: { evento: '$_id' }, pipeline: [
      { $match: { $expr: { $and: [{ $eq: ['$evento_id', '$$evento'] }, { $eq: ['$estado', 'Pagada'] }] } } },
    ], as: 'pagadas' } },
  ]).toArray();

  respuesta.json({
    eventos: eventos.map((evento) => ({
      id: evento._id,
      nombre: evento.nombre,
      subtitulo: evento.subtitulo,
      fecha_hora: evento.fecha_hora,
      lugar: evento.lugar,
      ciudad: evento.ciudad,
      forma: evento.forma,
      categoria: evento.categoria.nombre,
      estado: evento.estado,
      aforo: evento.sectores.reduce((suma, sector) => suma + sector.aforo, 0),
      vendidas: evento.pagadas.reduce((suma, reserva) => suma + reserva.cantidad, 0),
    })),
  });
});

// Datos de un evento para editarlo
rutas.get('/eventos/:id', async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  const evento = await eventoPropio(baseDeDatos, peticion.params.id, peticion.usuario._id);
  if (!evento) return respuesta.status(404).json({ mensaje: 'Este evento no existe.' });
  const sectores = await baseDeDatos.collection('sectores').find({ evento_id: evento._id }).sort({ precio: 1 }).toArray();

  // Fecha y hora en la zona de Costa Rica para el formulario
  const local = new Date(evento.fecha_hora.getTime() - 6 * 60 * 60 * 1000).toISOString();
  respuesta.json({
    evento: {
      id: evento._id,
      nombre: evento.nombre,
      subtitulo: evento.subtitulo,
      descripcion: evento.descripcion,
      categoria_id: evento.categoria_id,
      fecha: local.slice(0, 10),
      hora: local.slice(11, 16),
      lugar: evento.lugar,
      ciudad: evento.ciudad,
      forma: evento.forma,
      estado: evento.estado,
      sectores: sectores.map((sector) => ({
        id: sector._id, tipo_sector_id: sector.tipo_sector_id, nombre: sector.nombre, precio: sector.precio, aforo: sector.aforo, ocupadas: sector.aforo - sector.disponibles,
      })),
    },
  });
});

// RF-12: crea un evento como borrador, o publicado si se pide
rutas.post('/eventos', async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  const { evento, errores } = await validarEvento(baseDeDatos, peticion.body);
  if (Object.keys(errores).length) return respuesta.status(400).json({ mensaje: 'Revisá los datos marcados.', errores });

  const { sectores, ...datos } = evento;
  const { insertedId } = await baseDeDatos.collection('eventos').insertOne({
    ...datos,
    organizador_id: peticion.usuario._id,
    imagen_url: null,
    estado: peticion.body.publicar ? 'Publicado' : 'Borrador',
  });
  await baseDeDatos.collection('sectores').insertMany(sectores.map(({ tipo_sector_id: tipoSectorId, nombre, precio, aforo }) => ({
    evento_id: insertedId, tipo_sector_id: tipoSectorId, nombre, precio, aforo, disponibles: aforo,
  })));
  await registrarAuditoria(peticion.usuario._id, 'Creación de evento', evento.nombre);
  respuesta.status(201).json({ evento: { id: insertedId } });
});

// RF-12: edita un evento y sus sectores sin bajar el aforo por debajo de lo vendido
rutas.put('/eventos/:id', async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  const actual = await eventoPropio(baseDeDatos, peticion.params.id, peticion.usuario._id);
  if (!actual) return respuesta.status(404).json({ mensaje: 'Este evento no existe.' });
  if (actual.estado === 'Cancelado') return respuesta.status(409).json({ mensaje: 'Un evento cancelado no se puede editar.' });

  const { evento, errores } = await validarEvento(baseDeDatos, peticion.body);
  const coleccionSectores = baseDeDatos.collection('sectores');
  const existentes = await coleccionSectores.find({ evento_id: actual._id }).toArray();
  const enviados = new Set(evento.sectores.filter((sector) => sector.id).map((sector) => sector.id));

  for (const sector of existentes) {
    const ocupadas = sector.aforo - sector.disponibles;
    const nuevo = evento.sectores.find((s) => s.id === String(sector._id));
    if (!nuevo && ocupadas > 0) errores.sectores = `"${sector.nombre}" ya tiene entradas vendidas y no se puede quitar.`;
    if (nuevo && nuevo.aforo < ocupadas) errores.sectores = `El aforo de "${nuevo.nombre}" no puede ser menor a las ${ocupadas} entradas ya vendidas o apartadas.`;
  }
  if (Object.keys(errores).length) return respuesta.status(400).json({ mensaje: 'Revisá los datos marcados.', errores });

  const { sectores, ...datos } = evento;
  await baseDeDatos.collection('eventos').updateOne({ _id: actual._id }, { $set: datos });

  for (const sector of existentes) {
    if (!enviados.has(String(sector._id))) {
      await coleccionSectores.deleteOne({ _id: sector._id, $expr: { $eq: ['$aforo', '$disponibles'] } });
    }
  }
  for (const sector of sectores) {
    if (sector.id && existentes.some((s) => String(s._id) === sector.id)) {
      // Ajusta disponibles con la diferencia de aforo, así no se pisan compras que ocurran al mismo tiempo
      const anterior = existentes.find((s) => String(s._id) === sector.id);
      await coleccionSectores.updateOne(
        { _id: anterior._id },
        { $set: { tipo_sector_id: sector.tipo_sector_id, nombre: sector.nombre, precio: sector.precio, aforo: sector.aforo }, $inc: { disponibles: sector.aforo - anterior.aforo } },
      );
    } else {
      await coleccionSectores.insertOne({ evento_id: actual._id, tipo_sector_id: sector.tipo_sector_id, nombre: sector.nombre, precio: sector.precio, aforo: sector.aforo, disponibles: sector.aforo });
    }
  }
  await registrarAuditoria(peticion.usuario._id, 'Edición de evento', evento.nombre);
  respuesta.json({ evento: { id: actual._id } });
});

// Publica un borrador para que aparezca en la cartelera
rutas.post('/eventos/:id/publicar', async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  const evento = await eventoPropio(baseDeDatos, peticion.params.id, peticion.usuario._id);
  if (!evento) return respuesta.status(404).json({ mensaje: 'Este evento no existe.' });
  if (evento.estado !== 'Borrador') return respuesta.status(409).json({ mensaje: 'Solo se pueden publicar eventos en borrador.' });
  if (evento.fecha_hora <= new Date()) return respuesta.status(409).json({ mensaje: 'La fecha del evento ya pasó. Cambiala antes de publicar.' });

  await baseDeDatos.collection('eventos').updateOne({ _id: evento._id }, { $set: { estado: 'Publicado' } });
  await registrarAuditoria(peticion.usuario._id, 'Publicación de evento', evento.nombre);
  respuesta.json({ mensaje: `${evento.nombre} ya aparece en la cartelera.` });
});

// Cancela el evento y detiene la venta de entradas
rutas.post('/eventos/:id/cancelar', async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  const evento = await eventoPropio(baseDeDatos, peticion.params.id, peticion.usuario._id);
  if (!evento) return respuesta.status(404).json({ mensaje: 'Este evento no existe.' });
  if (evento.estado === 'Cancelado') return respuesta.status(409).json({ mensaje: 'Este evento ya estaba cancelado.' });

  await baseDeDatos.collection('eventos').updateOne({ _id: evento._id }, { $set: { estado: 'Cancelado' } });
  await registrarAuditoria(peticion.usuario._id, 'Cancelación de evento', evento.nombre);
  respuesta.json({ mensaje: `${evento.nombre} quedó cancelado.` });
});

// RF-14: valida una entrada en el acceso y la marca como usada
rutas.post('/validar', async (peticion, respuesta) => {
  const codigo = String(peticion.body.codigo || '').trim().toUpperCase();
  if (!/^TQ-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(codigo)) return respuesta.status(400).json({ resultado: 'formato', mensaje: 'El código tiene el formato TQ-XXXX-XXXX.' });

  const baseDeDatos = await obtenerBaseDeDatos();
  const [entrada] = await baseDeDatos.collection('entradas').aggregate([
    { $match: { codigo_unico: codigo } },
    { $lookup: { from: 'reservas', localField: 'reserva_id', foreignField: '_id', as: 'reserva' } },
    { $unwind: '$reserva' },
    { $lookup: { from: 'eventos', localField: 'reserva.evento_id', foreignField: '_id', as: 'evento' } },
    { $unwind: '$evento' },
    { $lookup: { from: 'sectores', localField: 'reserva.sector_id', foreignField: '_id', as: 'sector' } },
    { $unwind: '$sector' },
    { $lookup: { from: 'usuarios', localField: 'reserva.usuario_id', foreignField: '_id', as: 'cliente' } },
    { $unwind: '$cliente' },
  ]).toArray();

  if (!entrada) return respuesta.status(404).json({ resultado: 'no_existe', mensaje: 'No existe una entrada con ese código.' });
  if (!entrada.evento.organizador_id.equals(peticion.usuario._id)) {
    return respuesta.status(403).json({ resultado: 'ajena', mensaje: 'Esta entrada es de un evento de otro organizador.' });
  }

  const datos = { codigo, evento: entrada.evento.nombre, sector: entrada.sector.nombre, titular: entrada.cliente.nombre };
  if (entrada.estado === 'Anulada') return respuesta.status(409).json({ resultado: 'anulada', mensaje: 'Esta entrada fue anulada.', entrada: datos });

  // Solo la marca quien logra cambiarla de Válida a Usada, así no se usa dos veces
  const ahora = new Date();
  const cambio = await baseDeDatos.collection('entradas').updateOne({ _id: entrada._id, estado: 'Válida' }, { $set: { estado: 'Usada', fecha_uso: ahora } });
  if (cambio.modifiedCount === 0) {
    const actual = await baseDeDatos.collection('entradas').findOne({ _id: entrada._id });
    return respuesta.status(409).json({ resultado: 'usada', mensaje: 'Esta entrada ya fue usada.', entrada: { ...datos, fecha_uso: actual.fecha_uso } });
  }

  await registrarAuditoria(peticion.usuario._id, 'Validación de entrada', `${codigo} de ${entrada.evento.nombre}`);
  respuesta.json({ resultado: 'valida', mensaje: 'Entrada válida. Puede ingresar.', entrada: { ...datos, fecha_uso: ahora } });
});

module.exports = rutas;
