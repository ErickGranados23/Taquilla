const express = require('express');
const crypto = require('crypto');
const { ObjectId } = require('mongodb');
const { obtenerBaseDeDatos } = require('../conexion');
const { requiereSesion, requiereRol } = require('../sesion');
const { registrarAuditoria } = require('../auditoria');
const { liberarReservasVencidas, MINUTOS_RESERVA } = require('../reservas');

const rutas = express.Router();
// Todas estas rutas son solo para clientes con sesión iniciada
const soloClientes = [requiereSesion, requiereRol('Cliente')];

// Respuestas de la pasarela simulada según la tarjeta de prueba
const TARJETAS_PRUEBA = {
  '4111111111111111': { estado: 'Aprobado', mensaje: 'Pago aprobado. Tus entradas están listas.' },
  '4000000000000002': { estado: 'Rechazado', mensaje: 'Pago rechazado por fondos insuficientes.' },
  '4000000000000003': { estado: 'Rechazado', mensaje: 'Tarjeta bloqueada. Usá otro medio de pago.' },
  '4000000000000009': { estado: 'Error', mensaje: 'No pudimos procesar el pago. Intentá nuevamente.' },
};
const TIEMPO_PROCESAMIENTO_MS = 1500;

const esperar = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));

// Código legible sin letras que se confundan (O, I, 0, 1)
function codigoAleatorio(prefijo) {
  const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  const texto = Array.from(bytes, (byte) => caracteres[byte % caracteres.length]).join('');
  return `${prefijo}-${texto.slice(0, 4)}-${texto.slice(4)}`;
}

// Busca una reserva del usuario de la sesión con los datos del evento y el sector
async function buscarReserva(baseDeDatos, id, usuarioId) {
  if (!ObjectId.isValid(id)) return null;
  const [reserva] = await baseDeDatos.collection('reservas').aggregate([
    { $match: { _id: new ObjectId(id), usuario_id: usuarioId } },
    { $lookup: { from: 'sectores', localField: 'sector_id', foreignField: '_id', as: 'sector' } },
    { $unwind: '$sector' },
    { $lookup: { from: 'eventos', localField: 'evento_id', foreignField: '_id', as: 'evento' } },
    { $unwind: '$evento' },
    { $lookup: { from: 'categorias', localField: 'evento.categoria_id', foreignField: '_id', as: 'categoria' } },
    { $unwind: '$categoria' },
  ]).toArray();
  return reserva || null;
}

const eventoResumido = (reserva) => ({
  id: reserva.evento._id,
  nombre: reserva.evento.nombre,
  subtitulo: reserva.evento.subtitulo,
  fecha_hora: reserva.evento.fecha_hora,
  lugar: reserva.evento.lugar,
  ciudad: reserva.evento.ciudad,
  forma: reserva.evento.forma,
  categoria: reserva.categoria.nombre,
});

const reservaPublica = (reserva) => ({
  id: reserva._id,
  estado: reserva.estado,
  cantidad: reserva.cantidad,
  precio_unitario: reserva.precio_unitario,
  monto_total: reserva.monto_total,
  vence_en: reserva.vence_en,
  segundos_restantes: Math.max(0, Math.floor((new Date(reserva.vence_en) - Date.now()) / 1000)),
  sector: reserva.sector.nombre,
  evento: eventoResumido(reserva),
});

// RF-06 y RF-07: aparta las entradas por 10 minutos
rutas.post('/reservas', soloClientes, async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  await liberarReservasVencidas();

  const { sector_id: sectorId } = peticion.body;
  const cantidad = Number(peticion.body.cantidad);
  const configuracion = await baseDeDatos.collection('configuracion').findOne({ _id: 'general' });
  const maximo = configuracion?.maximo_por_compra || 6;

  if (!ObjectId.isValid(sectorId)) return respuesta.status(400).json({ mensaje: 'Elegí un sector.' });
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > maximo) {
    return respuesta.status(400).json({ mensaje: `Podés comprar entre 1 y ${maximo} entradas.` });
  }

  const sectores = baseDeDatos.collection('sectores');
  const sector = await sectores.findOne({ _id: new ObjectId(sectorId) });
  const evento = sector && await baseDeDatos.collection('eventos').findOne({ _id: sector.evento_id });
  if (!evento || evento.estado !== 'Publicado' || evento.fecha_hora < new Date()) {
    return respuesta.status(404).json({ mensaje: 'Este evento ya no tiene entradas a la venta.' });
  }

  // RNF-04: revisa y descuenta en una sola operación para no superar el aforo
  const descontado = await sectores.findOneAndUpdate(
    { _id: sector._id, disponibles: { $gte: cantidad } },
    { $inc: { disponibles: -cantidad } },
  );
  if (!descontado) return respuesta.status(409).json({ mensaje: 'Ya no quedan suficientes entradas en este sector.' });

  const ahora = new Date();
  const reserva = {
    usuario_id: peticion.usuario._id,
    evento_id: evento._id,
    sector_id: sector._id,
    cantidad,
    precio_unitario: sector.precio,
    monto_total: sector.precio * cantidad,
    estado: 'Activa',
    vence_en: new Date(ahora.getTime() + MINUTOS_RESERVA * 60 * 1000),
    fecha_creacion: ahora,
  };
  const { insertedId } = await baseDeDatos.collection('reservas').insertOne(reserva);
  respuesta.status(201).json({ reserva: { id: insertedId } });
});

// Datos de una reserva para la pantalla de pago
rutas.get('/reservas/:id', soloClientes, async (peticion, respuesta) => {
  await liberarReservasVencidas();
  const baseDeDatos = await obtenerBaseDeDatos();
  const reserva = await buscarReserva(baseDeDatos, peticion.params.id, peticion.usuario._id);
  if (!reserva) return respuesta.status(404).json({ mensaje: 'Esta reserva no existe.' });
  respuesta.json({ reserva: reservaPublica(reserva) });
});

// El cliente cancela la compra antes de pagar y las entradas vuelven al sector
rutas.delete('/reservas/:id', soloClientes, async (peticion, respuesta) => {
  if (!ObjectId.isValid(peticion.params.id)) return respuesta.status(404).json({ mensaje: 'Esta reserva no existe.' });
  const baseDeDatos = await obtenerBaseDeDatos();
  const reserva = await baseDeDatos.collection('reservas').findOneAndUpdate(
    { _id: new ObjectId(peticion.params.id), usuario_id: peticion.usuario._id, estado: 'Activa' },
    { $set: { estado: 'Cancelada' } },
  );
  if (reserva) {
    await baseDeDatos.collection('sectores').updateOne({ _id: reserva.sector_id }, { $inc: { disponibles: reserva.cantidad } });
  }
  respuesta.json({ mensaje: 'Compra cancelada.' });
});

// RF-08 y RF-09: pago en la pasarela simulada y generación de las entradas
rutas.post('/pagos', soloClientes, async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  const numero = String(peticion.body.numero || '').replace(/\s/g, '');
  const nombre = String(peticion.body.nombre || '').trim();
  const vencimiento = String(peticion.body.vencimiento || '').replace(/\s/g, '');
  const cvv = String(peticion.body.cvv || '');

  const errores = {};
  if (!/^\d{16}$/.test(numero)) errores.numero = 'El número de tarjeta debe tener 16 dígitos.';
  if (nombre.length < 3) errores.nombre = 'Escribí el nombre como aparece en la tarjeta.';
  const partesFecha = vencimiento.match(/^(\d{2})\/(\d{2})$/);
  if (!partesFecha || Number(partesFecha[1]) < 1 || Number(partesFecha[1]) > 12) {
    errores.vencimiento = 'Usá el formato MM/AA.';
  } else {
    const finDeMes = new Date(2000 + Number(partesFecha[2]), Number(partesFecha[1]), 1);
    if (finDeMes <= new Date()) errores.vencimiento = 'Esta tarjeta está vencida.';
  }
  if (!/^\d{3}$/.test(cvv)) errores.cvv = 'El CVV tiene 3 dígitos.';
  if (Object.keys(errores).length) return respuesta.status(400).json({ mensaje: 'Revisá los datos de la tarjeta.', errores });

  await liberarReservasVencidas();
  const reserva = await buscarReserva(baseDeDatos, peticion.body.reserva_id, peticion.usuario._id);
  if (!reserva) return respuesta.status(404).json({ mensaje: 'Esta reserva no existe.' });
  if (reserva.estado !== 'Activa') return respuesta.status(409).json({ mensaje: 'Tu reserva venció. Volvé a elegir tus entradas.' });

  // Solo se guardan los últimos 4 dígitos; nunca el número completo ni el CVV
  const transacciones = baseDeDatos.collection('transacciones');
  const transaccion = {
    reserva_id: reserva._id,
    usuario_id: peticion.usuario._id,
    codigo: codigoAleatorio('TX'),
    fecha_hora: new Date(),
    monto: reserva.monto_total,
    ultimos4: numero.slice(-4),
    estado: 'Pendiente',
  };
  const { insertedId: transaccionId } = await transacciones.insertOne(transaccion);

  await esperar(TIEMPO_PROCESAMIENTO_MS);
  const resultado = TARJETAS_PRUEBA[numero] || { estado: 'Rechazado', mensaje: 'Usá una tarjeta de prueba.' };

  if (resultado.estado === 'Aprobado') {
    // La reserva pasa a pagada solo si sigue activa y no venció durante el pago
    const pagada = await baseDeDatos.collection('reservas').updateOne(
      { _id: reserva._id, estado: 'Activa', vence_en: { $gt: new Date() } },
      { $set: { estado: 'Pagada', fecha_pago: new Date() } },
    );
    if (pagada.modifiedCount === 0) {
      resultado.estado = 'Error';
      resultado.mensaje = 'Tu reserva venció durante el pago y no se hizo el cobro.';
    }
  }

  await transacciones.updateOne({ _id: transaccionId }, { $set: { estado: resultado.estado } });
  await registrarAuditoria(peticion.usuario._id, 'Pago', `${transaccion.codigo} ${resultado.estado} ₡${transaccion.monto}`);

  if (resultado.estado !== 'Aprobado') {
    return respuesta.status(402).json({ mensaje: resultado.mensaje, estado: resultado.estado, codigo: transaccion.codigo });
  }

  const entradas = Array.from({ length: reserva.cantidad }, () => ({
    reserva_id: reserva._id,
    codigo_unico: codigoAleatorio('TQ'),
    estado: 'Válida',
    fecha_uso: null,
  }));
  await baseDeDatos.collection('entradas').createIndex({ codigo_unico: 1 }, { unique: true });
  await baseDeDatos.collection('entradas').insertMany(entradas);
  await registrarAuditoria(peticion.usuario._id, 'Compra', `${reserva.cantidad} entradas de ${reserva.evento.nombre}, ${reserva.sector.nombre}`);

  respuesta.json({ mensaje: resultado.mensaje, codigo: transaccion.codigo, reserva_id: reserva._id });
});

// RF-11: historial de compras del cliente
rutas.get('/compras', soloClientes, async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  const reservas = await baseDeDatos.collection('reservas').aggregate([
    { $match: { usuario_id: peticion.usuario._id, estado: { $in: ['Pagada', 'Anulada'] } } },
    { $sort: { fecha_pago: -1 } },
    { $lookup: { from: 'sectores', localField: 'sector_id', foreignField: '_id', as: 'sector' } },
    { $unwind: '$sector' },
    { $lookup: { from: 'eventos', localField: 'evento_id', foreignField: '_id', as: 'evento' } },
    { $unwind: '$evento' },
    { $lookup: { from: 'categorias', localField: 'evento.categoria_id', foreignField: '_id', as: 'categoria' } },
    { $unwind: '$categoria' },
    { $lookup: { from: 'entradas', localField: '_id', foreignField: 'reserva_id', as: 'entradas' } },
  ]).toArray();

  respuesta.json({
    compras: reservas.map((reserva) => ({
      ...reservaPublica(reserva),
      fecha_pago: reserva.fecha_pago,
      usadas: reserva.entradas.filter((entrada) => entrada.estado === 'Usada').length,
    })),
  });
});

// Detalle de una compra con sus entradas digitales
rutas.get('/compras/:id', soloClientes, async (peticion, respuesta) => {
  const baseDeDatos = await obtenerBaseDeDatos();
  const reserva = await buscarReserva(baseDeDatos, peticion.params.id, peticion.usuario._id);
  if (!reserva || !['Pagada', 'Anulada'].includes(reserva.estado)) return respuesta.status(404).json({ mensaje: 'Esta compra no existe.' });

  const [entradas, transaccion] = await Promise.all([
    baseDeDatos.collection('entradas').find({ reserva_id: reserva._id }).toArray(),
    baseDeDatos.collection('transacciones').findOne({ reserva_id: reserva._id, estado: { $in: ['Aprobado', 'Reembolsado'] } }),
  ]);

  respuesta.json({
    compra: {
      ...reservaPublica(reserva),
      titular: peticion.usuario.nombre,
      correo: peticion.usuario.correo,
      transaccion: transaccion && { codigo: transaccion.codigo, ultimos4: transaccion.ultimos4, estado: transaccion.estado, fecha_hora: transaccion.fecha_hora },
      entradas: entradas.map((entrada) => ({ codigo: entrada.codigo_unico, estado: entrada.estado })),
    },
  });
});

module.exports = rutas;
