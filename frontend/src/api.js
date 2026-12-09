// Hace una petición a la API con la sesión guardada y devuelve los datos o lanza el error
export async function llamarApi(ruta, { metodo = 'GET', datos, token } = {}) {
  const respuesta = await fetch(`/api${ruta}`, {
    method: metodo,
    headers: {
      ...(datos && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: datos ? JSON.stringify(datos) : undefined,
  });
  const contenido = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    const error = new Error(contenido.mensaje || 'No se pudo completar la acción.');
    error.errores = contenido.errores || {};
    error.estado = respuesta.status;
    error.datos = contenido;
    throw error;
  }
  return contenido;
}
