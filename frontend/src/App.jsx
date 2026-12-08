import { Navigate, Route, Routes } from 'react-router-dom';
import { useSesion } from './sesion.jsx';
import Encabezado from './componentes/Encabezado.jsx';
import Cartelera from './paginas/Cartelera.jsx';
import DetalleEvento from './paginas/DetalleEvento.jsx';
import IniciarSesion from './paginas/IniciarSesion.jsx';
import CrearCuenta from './paginas/CrearCuenta.jsx';

// Las pantallas de acceso no se muestran a quien ya inició sesión
function SoloSinSesion({ children }) {
  const { usuario, cargando } = useSesion();
  if (cargando) return null;
  return usuario ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <>
      <Encabezado />
      <Routes>
        <Route path="/" element={<Cartelera />} />
        <Route path="/eventos/:id" element={<DetalleEvento />} />
        <Route path="/iniciar-sesion" element={<SoloSinSesion><IniciarSesion /></SoloSinSesion>} />
        <Route path="/crear-cuenta" element={<SoloSinSesion><CrearCuenta /></SoloSinSesion>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
