const { obtenerBaseDeDatos } = require('./conexion');

// Guarda una acción importante en la colección de auditoría (RNF-10)
async function registrarAuditoria(usuarioId, accion, detalle = '') {
  const baseDeDatos = await obtenerBaseDeDatos();
  await baseDeDatos.collection('auditoria').insertOne({
    usuario_id: usuarioId,
    accion,
    detalle,
    fecha_hora: new Date(),
  });
}

module.exports = { registrarAuditoria };
