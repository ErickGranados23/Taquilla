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

## Datos de prueba

La primera vez que se abre la cartelera, el sistema carga 10 eventos, 3 categorías
(Conciertos, Teatro y Deportes) y 2 organizadores.

| Cuenta | Correo | Contraseña |
| --- | --- | --- |
| Organizador | ricardo.vargas@ejemplo.com | Organizador2026 |
| Organizador | silvia.perez@ejemplo.com | Organizador2026 |

Para comprar, se crea una cuenta de cliente desde "Crear cuenta".

## Tarjetas de prueba de la pasarela simulada

| Tarjeta | Resultado |
| --- | --- |
| 4111 1111 1111 1111 | Aprobado |
| 4000 0000 0000 0002 | Rechazado por fondos insuficientes |
| 4000 0000 0000 0003 | Tarjeta bloqueada |
| 4000 0000 0000 0009 | Error al procesar |

Se acepta cualquier vencimiento futuro y cualquier CVV de 3 dígitos. Solo se guardan
los últimos 4 dígitos de la tarjeta.

## Integrantes y responsabilidades
Erick Granados: arquitectura, base de datos, API, reservas, pago simulado y publicación en Vercel.
Johana Elizondo: configuración de MongoDB Atlas, mockups, pruebas del sistema y manual de usuario.