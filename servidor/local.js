// Levanta la API en la computadora para probar sin publicar
require('dotenv').config();
const app = require('./app');

const puerto = process.env.PUERTO || 3000;
app.listen(puerto, () => console.log(`API en http://localhost:${puerto}/api/salud`));
