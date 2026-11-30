const { MongoClient } = require('mongodb');

// Se reutiliza la misma conexión entre peticiones para no abrir una nueva cada vez
let conexionPendiente = null;

async function obtenerBaseDeDatos() {
  if (!conexionPendiente) {
    const cliente = new MongoClient(process.env.MONGODB_URI);
    conexionPendiente = cliente.connect();
  }
  const cliente = await conexionPendiente;
  return cliente.db(process.env.NOMBRE_BASE_DATOS || 'taquilla');
}

module.exports = { obtenerBaseDeDatos };
