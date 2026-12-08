const bcrypt = require('bcryptjs');

// Contraseña de las cuentas de organizador de prueba (se documenta en el README)
const CONTRASENA_ORGANIZADORES = 'Organizador2026';

const categorias = ['Conciertos', 'Teatro', 'Deportes'];

const organizadores = [
  { nombre: 'Ricardo Vargas', correo: 'ricardo.vargas@ejemplo.com' },
  { nombre: 'Silvia Pérez', correo: 'silvia.perez@ejemplo.com' },
];

// Cada evento: organizador (posición en la lista), categoría, datos y sectores [nombre, precio, aforo]
const eventos = [
  { organizador: 0, categoria: 'Conciertos', nombre: 'Marea Baja', subtitulo: 'Gira Sal', forma: 'sol', fecha: '2026-12-12T20:00', lugar: 'Parque Viva', ciudad: 'Alajuela',
    descripcion: 'La banda presenta en vivo su tercer disco, Sal, con invitados sorpresa y un repertorio de dos horas. Las puertas abren a las 6:30 p. m.',
    sectores: [['Gramilla', 15000, 400], ['Graderías', 22000, 150], ['Platea preferencial', 38000, 40]] },
  { organizador: 1, categoria: 'Teatro', nombre: 'La casa de Bernarda Alba', subtitulo: 'Compañía Nacional de Teatro', forma: 'telon', fecha: '2026-12-18T19:30', lugar: 'Teatro Nacional', ciudad: 'San José',
    descripcion: 'El clásico de Federico García Lorca en una puesta en escena contemporánea. Duración aproximada de 1 hora y 40 minutos, sin intermedio.',
    sectores: [['Platea', 8000, 200], ['Palco', 14000, 40], ['Galería', 5000, 120]] },
  { organizador: 0, categoria: 'Deportes', nombre: 'Final de baloncesto', subtitulo: 'Toros vs. Halcones', forma: 'cancha', fecha: '2026-12-13T17:00', lugar: 'Gimnasio Nacional', ciudad: 'San José',
    descripcion: 'El partido decisivo de la temporada nacional. Las puertas abren una hora antes del inicio.',
    sectores: [['General', 5000, 500], ['Preferencial', 9000, 150]] },
  { organizador: 1, categoria: 'Teatro', nombre: 'Sinfonía n.º 9', subtitulo: 'Beethoven', forma: 'ondas', fecha: '2026-12-19T20:00', lugar: 'Teatro Nacional', ciudad: 'San José',
    descripcion: 'La Orquesta Sinfónica Nacional interpreta la Novena de Beethoven junto al Coro Sinfónico Nacional.',
    sectores: [['Platea', 12000, 200], ['Palco', 18000, 40], ['Galería', 7000, 120]] },
  { organizador: 0, categoria: 'Conciertos', nombre: 'Festival Volcán', subtitulo: 'Tres escenarios', forma: 'volcan', fecha: '2027-01-09T14:00', lugar: 'Finca El Mirador', ciudad: 'Liberia',
    descripcion: 'Un día completo de música en vivo con más de 15 artistas nacionales en tres escenarios. Incluye zona de comidas.',
    sectores: [['General', 20000, 2500], ['Zona preferencial', 35000, 600], ['Camping', 48000, 300]] },
  { organizador: 0, categoria: 'Deportes', nombre: 'Carrera nocturna 10K', subtitulo: 'La Sabana', forma: 'pista', fecha: '2027-01-16T19:00', lugar: 'Parque La Sabana', ciudad: 'San José',
    descripcion: 'Recorrido de 10 kilómetros por el parque La Sabana. La inscripción incluye camiseta, medalla y chip de tiempo.',
    sectores: [['Corredores', 14000, 800]] },
  { organizador: 1, categoria: 'Conciertos', nombre: 'Cuarteto Brisa', subtitulo: 'Noche de jazz', forma: 'ondas', fecha: '2026-12-16T20:00', lugar: 'Teatro Melico Salazar', ciudad: 'San José',
    descripcion: 'Una noche de jazz con composiciones propias y versiones de clásicos latinoamericanos.',
    sectores: [['Platea', 10000, 180], ['Balcón', 7000, 100]] },
  { organizador: 1, categoria: 'Teatro', nombre: 'Improvisando', subtitulo: 'Comedia en vivo', forma: 'telon', fecha: '2027-01-22T20:00', lugar: 'Teatro Lucho Barahona', ciudad: 'San José',
    descripcion: 'Un espectáculo de comedia donde el público elige las historias. Cada función es diferente.',
    sectores: [['General', 6000, 150]] },
  { organizador: 0, categoria: 'Deportes', nombre: 'Clásico de fútbol', subtitulo: 'Fecha 3 del Clausura', forma: 'cancha', fecha: '2027-01-24T11:00', lugar: 'Estadio Nacional', ciudad: 'San José',
    descripcion: 'El primer clásico del torneo de Clausura. Se recomienda llegar con anticipación por los controles de ingreso.',
    sectores: [['Sol general', 7000, 1500], ['Sombra', 12000, 800], ['Platea', 20000, 300]] },
  { organizador: 1, categoria: 'Conciertos', nombre: 'Coro de Cartago', subtitulo: 'Concierto navideño', forma: 'sol', fecha: '2026-12-20T18:00', lugar: 'Basílica de los Ángeles', ciudad: 'Cartago',
    descripcion: 'Villancicos tradicionales y obras corales de temporada interpretados por más de 40 voces.',
    sectores: [['General', 4000, 300], ['Reservado', 8000, 60]] },
];

let datosListos = null;

// Carga los datos de prueba una sola vez; la marca en "configuracion" evita duplicarlos
async function asegurarDatosPrueba(baseDeDatos) {
  if (!datosListos) {
    datosListos = cargarDatos(baseDeDatos).catch((error) => {
      datosListos = null;
      throw error;
    });
  }
  return datosListos;
}

async function cargarDatos(baseDeDatos) {
  const configuracion = baseDeDatos.collection('configuracion');
  if (await configuracion.findOne({ _id: 'datos_prueba' })) return;
  try {
    await configuracion.insertOne({ _id: 'datos_prueba', fecha_carga: new Date() });
  } catch (error) {
    if (error.code === 11000) return; // Otra instancia ya los está cargando
    throw error;
  }

  await configuracion.updateOne({ _id: 'general' }, { $setOnInsert: { maximo_por_compra: 6 } }, { upsert: true });

  const resultadoCategorias = await baseDeDatos.collection('categorias').insertMany(categorias.map((nombre) => ({ nombre })));
  const idCategoria = (nombre) => resultadoCategorias.insertedIds[categorias.indexOf(nombre)];

  const usuarios = baseDeDatos.collection('usuarios');
  await usuarios.createIndex({ correo: 1 }, { unique: true });
  const contrasenaHash = await bcrypt.hash(CONTRASENA_ORGANIZADORES, 10);
  const idsOrganizadores = [];
  for (const organizador of organizadores) {
    const resultado = await usuarios.findOneAndUpdate(
      { correo: organizador.correo },
      { $setOnInsert: { ...organizador, contrasena_hash: contrasenaHash, rol: 'Organizador', estado: 'Activo', fecha_registro: new Date() } },
      { upsert: true, returnDocument: 'after' },
    );
    idsOrganizadores.push(resultado._id);
  }

  for (const evento of eventos) {
    const { insertedId } = await baseDeDatos.collection('eventos').insertOne({
      organizador_id: idsOrganizadores[evento.organizador],
      categoria_id: idCategoria(evento.categoria),
      nombre: evento.nombre,
      subtitulo: evento.subtitulo,
      descripcion: evento.descripcion,
      fecha_hora: new Date(`${evento.fecha}:00-06:00`),
      lugar: evento.lugar,
      ciudad: evento.ciudad,
      forma: evento.forma,
      imagen_url: null,
      estado: 'Publicado',
    });
    await baseDeDatos.collection('sectores').insertMany(evento.sectores.map(([nombre, precio, aforo]) => ({
      evento_id: insertedId, nombre, precio, aforo, disponibles: aforo,
    })));
  }

  await baseDeDatos.collection('eventos').createIndex({ estado: 1, fecha_hora: 1 });
  await baseDeDatos.collection('sectores').createIndex({ evento_id: 1 });
}

module.exports = { asegurarDatosPrueba, CONTRASENA_ORGANIZADORES };
