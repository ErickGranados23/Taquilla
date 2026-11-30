import { useEffect, useState } from 'react';

// Pantalla temporal que muestra si la API y la base de datos responden
export default function App() {
  const [estado, setEstado] = useState('Revisando la conexión...');

  useEffect(() => {
    fetch('/api/salud')
      .then((respuesta) => respuesta.json())
      .then((datos) => setEstado(`API ${datos.api}, base de datos ${datos.baseDeDatos}`))
      .catch(() => setEstado('No se pudo conectar con la API'));
  }, []);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 40 }}>
      <h1>Taquilla</h1>
      <p>{estado}</p>
    </main>
  );
}
