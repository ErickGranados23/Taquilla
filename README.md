# Taquilla

Sistema web de venta de entradas a eventos con pago simulado.
Proyecto del curso Bases de Datos, CUC. Integrantes: Erick Granados y Johana Elizondo.

## Tecnologías

- Frontend: React con Vite (carpeta `frontend`)
- API: Node.js con Express (carpeta `servidor`, publicada por medio de `api/index.js`)
- Base de datos: MongoDB Atlas
- Hosting: Vercel

## Instalación en una computadora

1. Instalar Node.js 20 o superior.
2. Copiar `.env.example` como `.env` y poner la cadena de conexión de MongoDB Atlas.
3. En la carpeta del proyecto, ejecutar `npm install`.
4. En la carpeta `frontend`, ejecutar `npm install`.

## Ejecución en una computadora

1. En la carpeta del proyecto: `npm run dev:api` (levanta la API en el puerto 3000).
2. En la carpeta `frontend`: `npm run dev` (abre las pantallas en http://localhost:5173).

## Publicación

Vercel publica el sistema cada vez que se suben cambios a la rama `main` de GitHub.
La variable `MONGODB_URI` se configura en Vercel, en Settings > Environment Variables.
