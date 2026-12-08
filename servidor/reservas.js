const { obtenerBaseDeDatos } = require('./conexion');

const MINUTOS_RESERVA = 10;

// Devuelve al sector las entradas de las reservas que vencieron sin pagarse (RF-07)
async function liberarReservasVencidas() {
  const baseDeDatos = await obtenerBaseDeDatos();
  const reservas = baseDeDatos.collection('reservas');
  const vencidas = await reservas.find({ estado: 'Activa', vence_en: { $lt: new Date() } }).toArray();

  for (const reserva of vencidas) {
    // Solo libera quien logra cambiar el estado, así las entradas no se devuelven dos veces
    const cambio = await reservas.updateOne({ _id: reserva._id, estado: 'Activa' }, { $set: { estado: 'Vencida' } });
    if (cambio.modifiedCount === 1) {
      await baseDeDatos.collection('sectores').updateOne({ _id: reserva.sector_id }, { $inc: { disponibles: reserva.cantidad } });
    }
  }
}

module.exports = { liberarReservasVencidas, MINUTOS_RESERVA };
