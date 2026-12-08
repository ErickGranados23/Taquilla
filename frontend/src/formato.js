// Formatos de fecha y dinero en la hora y moneda de Costa Rica
const zona = { timeZone: 'America/Costa_Rica' };

export const fechaCorta = (fecha) => {
  const dia = new Date(fecha).toLocaleDateString('es-CR', { ...zona, weekday: 'short', day: 'numeric', month: 'short' });
  const hora = new Date(fecha).toLocaleTimeString('es-CR', { ...zona, hour: 'numeric', minute: '2-digit' });
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1).replace(/\./g, '')}, ${hora}`;
};

export const fechaLarga = (fecha) => {
  const texto = new Date(fecha).toLocaleDateString('es-CR', { ...zona, weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

export const hora = (fecha) => new Date(fecha).toLocaleTimeString('es-CR', { ...zona, hour: 'numeric', minute: '2-digit' });

export const colones = (monto) => `₡${Number(monto).toLocaleString('es-CR').replace(/ | /g, ' ')}`;
