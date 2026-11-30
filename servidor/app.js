const express = require('express');
const { obtenerBaseDeDatos } = require('./conexion');

const app = express();
app.use(express.json());

// Ruta de prueba: confirma que la API responde y que la base de datos está conectada
app.get('/api/salud', async (peticion, respuesta) => {
  try {
    const baseDeDatos = await obtenerBaseDeDatos();
    await baseDeDatos.command({ ping: 1 });
    respuesta.json({ api: 'funcionando', baseDeDatos: 'conectada' });
  } catch (error) {
    respuesta.status(500).json({ api: 'funcionando', baseDeDatos: 'sin conexión', detalle: error.message });
  }
});

module.exports = app;
