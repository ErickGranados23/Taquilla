const express = require('express');
const { ObjectId } = require('mongodb');
const { obtenerBaseDeDatos } = require('../conexion');
const { asegurarDatosPrueba } = require('../datosPrueba');

const rutas = express.Router();
const EVENTOS_POR_PAGINA = 12;

async function baseConDatos() {
  const baseDeDatos = await obtenerBaseDeDatos();
  await asegurarDatosPrueba(baseDeDatos);
  return baseDeDatos;
}

// Evita que el texto buscado se interprete como expresión regular
const escaparTexto = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Une a cada evento su categoría y sus sectores, y calcula el precio desde
const unirDetalles = [
  { $lookup: { from: 'categorias', localField: 'categoria_id', foreignField: '_id', as: 'categoria' } },
  { $unwind: '$categoria' },
  { $lookup: { from: 'sectores', localField: '_id', foreignField: 'evento_id', as: 'sectores' } },
  { $addFields: { precio_desde: { $min: '$sectores.precio' }, disponibles: { $sum: '$sectores.disponibles' } } },
];

const eventoPublico = (evento) => ({
  id: evento._id,
  nombre: evento.nombre,
  subtitulo: evento.subtitulo,
  fecha_hora: evento.fecha_hora,
  lugar: evento.lugar,
  ciudad: evento.ciudad,
  forma: evento.forma,
  imagen_url: evento.imagen_url,
  estado: evento.estado,
  categoria: evento.categoria.nombre,
  precio_desde: evento.precio_desde,
  agotado: evento.disponibles === 0,
});

// Opciones de los filtros de la cartelera
rutas.get('/filtros', async (peticion, respuesta) => {
  const baseDeDatos = await baseConDatos();
  const publicados = { estado: 'Publicado', fecha_hora: { $gte: new Date() } };
  const [categorias, ciudades] = await Promise.all([
    baseDeDatos.collection('categorias').find().sort({ nombre: 1 }).toArray(),
    baseDeDatos.collection('eventos').distinct('ciudad', publicados),
  ]);
  respuesta.json({
    categorias: categorias.map((categoria) => ({ id: categoria._id, nombre: categoria.nombre })),
    ciudades: ciudades.sort(),
  });
});

// RF-03 y RF-04: cartelera con búsqueda, filtros y páginas
rutas.get('/', async (peticion, respuesta) => {
  const baseDeDatos = await baseConDatos();
  const { texto = '', categoria = '', ciudad = '', mes = '' } = peticion.query;
  const pagina = Math.max(1, parseInt(peticion.query.pagina, 10) || 1);

  const filtro = { estado: 'Publicado', fecha_hora: { $gte: new Date() } };
  const textoLimpio = String(texto).trim().slice(0, 60);
  if (textoLimpio) {
    const patron = new RegExp(escaparTexto(textoLimpio), 'i');
    filtro.$or = [{ nombre: patron }, { subtitulo: patron }, { lugar: patron }];
  }
  if (ObjectId.isValid(categoria)) filtro.categoria_id = new ObjectId(String(categoria));
  if (ciudad) filtro.ciudad = String(ciudad);
  if (/^\d{4}-\d{2}$/.test(mes)) {
    const [anio, numeroMes] = mes.split('-').map(Number);
    const inicio = new Date(`${mes}-01T00:00:00-06:00`);
    const siguiente = numeroMes === 12 ? `${anio + 1}-01` : `${anio}-${String(numeroMes + 1).padStart(2, '0')}`;
    filtro.fecha_hora = { $gte: new Date(Math.max(Date.now(), inicio.getTime())), $lt: new Date(`${siguiente}-01T00:00:00-06:00`) };
  }

  const [resultado] = await baseDeDatos.collection('eventos').aggregate([
    { $match: filtro },
    { $sort: { fecha_hora: 1 } },
    { $facet: {
      total: [{ $count: 'cantidad' }],
      eventos: [{ $skip: (pagina - 1) * EVENTOS_POR_PAGINA }, { $limit: EVENTOS_POR_PAGINA }, ...unirDetalles],
    } },
  ]).toArray();

  const total = resultado.total[0]?.cantidad || 0;
  respuesta.json({
    eventos: resultado.eventos.map(eventoPublico),
    total,
    pagina,
    paginas: Math.max(1, Math.ceil(total / EVENTOS_POR_PAGINA)),
  });
});

// RF-05: detalle del evento con sus sectores y entradas disponibles
rutas.get('/:id', async (peticion, respuesta) => {
  if (!ObjectId.isValid(peticion.params.id)) return respuesta.status(404).json({ mensaje: 'Este evento no existe.' });
  const baseDeDatos = await baseConDatos();

  const [evento] = await baseDeDatos.collection('eventos').aggregate([
    { $match: { _id: new ObjectId(peticion.params.id), estado: { $in: ['Publicado', 'Cancelado'] } } },
    ...unirDetalles,
  ]).toArray();
  if (!evento) return respuesta.status(404).json({ mensaje: 'Este evento no existe.' });

  const configuracion = await baseDeDatos.collection('configuracion').findOne({ _id: 'general' });
  respuesta.json({
    evento: {
      ...eventoPublico(evento),
      descripcion: evento.descripcion,
      sectores: evento.sectores
        .sort((a, b) => a.precio - b.precio)
        .map((sector) => ({ id: sector._id, nombre: sector.nombre, precio: sector.precio, disponibles: sector.disponibles })),
    },
    maximo_por_compra: configuracion?.maximo_por_compra || 6,
  });
});

module.exports = rutas;
