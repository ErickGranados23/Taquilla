const express = require('express');
const { obtenerBaseDeDatos } = require('./conexion');
const rutasAutenticacion = require('./rutas/autenticacion');
const rutasEventos = require('./rutas/eventos');
const rutasCompras = require('./rutas/compras');
const rutasUsuarios = require('./rutas/usuarios');
const rutasOrganizador = require('./rutas/organizador');
const rutasCatalogos = require('./rutas/catalogos');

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

app.use('/api/auth', rutasAutenticacion);
app.use('/api/eventos', rutasEventos);
app.use('/api/usuarios', rutasUsuarios);
app.use('/api/organizador', rutasOrganizador);
app.use('/api/catalogos', rutasCatalogos);
app.use('/api', rutasCompras);

// Cualquier otra ruta de la API no existe
app.use('/api', (peticion, respuesta) => respuesta.status(404).json({ mensaje: 'Esta ruta no existe.' }));

// Errores no previstos: se registran en el log de Vercel y se responde sin detalles internos
app.use((error, peticion, respuesta, siguiente) => {
  console.error(error);
  respuesta.status(500).json({ mensaje: 'Ocurrió un error en el servidor. Intentá de nuevo.' });
});

module.exports = app;
