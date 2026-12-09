const { obtenerBaseDeDatos } = require('./conexion');

let tiposListos = null;

// Crea el catálogo de tipos de sector a partir de los sectores que ya existen, una sola vez
async function asegurarTiposSector() {
  if (!tiposListos) {
    tiposListos = crearTiposSector().catch((error) => {
      tiposListos = null;
      throw error;
    });
  }
  return tiposListos;
}

async function crearTiposSector() {
  const baseDeDatos = await obtenerBaseDeDatos();
  const configuracion = baseDeDatos.collection('configuracion');
  if (await configuracion.findOne({ _id: 'tipos_sector' })) return;
  try {
    await configuracion.insertOne({ _id: 'tipos_sector', fecha_carga: new Date() });
  } catch (error) {
    if (error.code === 11000) return;
    throw error;
  }

  const tipos = baseDeDatos.collection('tipos_sector');
  const sectores = baseDeDatos.collection('sectores');
  const nombres = await sectores.distinct('nombre');
  for (const nombre of nombres.sort()) {
    const { insertedId } = await tipos.insertOne({ nombre });
    await sectores.updateMany({ nombre }, { $set: { tipo_sector_id: insertedId } });
  }
}

module.exports = { asegurarTiposSector };
