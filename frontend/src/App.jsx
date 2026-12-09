import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSesion } from './sesion.jsx';
import Encabezado from './componentes/Encabezado.jsx';
import Cartelera from './paginas/Cartelera.jsx';
import DetalleEvento from './paginas/DetalleEvento.jsx';
import IniciarSesion from './paginas/IniciarSesion.jsx';
import CrearCuenta from './paginas/CrearCuenta.jsx';
import Pago from './paginas/Pago.jsx';
import Entradas from './paginas/Entradas.jsx';
import MisCompras from './paginas/MisCompras.jsx';
import Usuarios from './paginas/Usuarios.jsx';
import MisEventos from './paginas/MisEventos.jsx';
import FormularioEvento from './paginas/FormularioEvento.jsx';
import Catalogos from './paginas/Catalogos.jsx';
import ValidarEntradas from './paginas/ValidarEntradas.jsx';

// Las pantallas de acceso no se muestran a quien ya inició sesión
function SoloSinSesion({ children }) {
  const { usuario, cargando } = useSesion();
  if (cargando) return null;
  return usuario ? <Navigate to="/" replace /> : children;
}

// Las pantallas de compra exigen sesión; si no hay, se pide iniciarla y luego se vuelve
function SoloConSesion({ children }) {
  const { usuario, cargando } = useSesion();
  const ubicacion = useLocation();
  if (cargando) return null;
  return usuario ? children : <Navigate to="/iniciar-sesion" replace state={{ desde: ubicacion.pathname + ubicacion.search }} />;
}

// Pantallas que solo puede abrir un rol; los demás vuelven a la cartelera
function SoloRol({ rol, children }) {
  const { usuario, cargando } = useSesion();
  if (cargando) return null;
  return usuario?.rol === rol ? children : <Navigate to="/" replace />;
}

// La cartelera es para visitantes y clientes; el administrador y el organizador van a su panel
const panelPorRol = { Administrador: '/admin/usuarios', Organizador: '/organizador' };
function SoloPublico({ children }) {
  const { usuario, cargando } = useSesion();
  if (cargando) return null;
  return panelPorRol[usuario?.rol] ? <Navigate to={panelPorRol[usuario.rol]} replace /> : children;
}

export default function App() {
  return (
    <>
      <Encabezado />
      <Routes>
        <Route path="/" element={<SoloPublico><Cartelera /></SoloPublico>} />
        <Route path="/eventos/:id" element={<SoloPublico><DetalleEvento /></SoloPublico>} />
        <Route path="/pago/:id" element={<SoloConSesion><Pago /></SoloConSesion>} />
        <Route path="/compras/:id" element={<SoloConSesion><Entradas /></SoloConSesion>} />
        <Route path="/mis-compras" element={<SoloConSesion><MisCompras /></SoloConSesion>} />
        <Route path="/organizador" element={<SoloRol rol="Organizador"><MisEventos /></SoloRol>} />
        <Route path="/organizador/nuevo" element={<SoloRol rol="Organizador"><FormularioEvento /></SoloRol>} />
        <Route path="/organizador/eventos/:id" element={<SoloRol rol="Organizador"><FormularioEvento /></SoloRol>} />
        <Route path="/organizador/catalogos" element={<SoloRol rol="Organizador"><Catalogos /></SoloRol>} />
        <Route path="/organizador/validar" element={<SoloRol rol="Organizador"><ValidarEntradas /></SoloRol>} />
        <Route path="/admin/usuarios" element={<SoloRol rol="Administrador"><Usuarios /></SoloRol>} />
        <Route path="/iniciar-sesion" element={<SoloSinSesion><IniciarSesion /></SoloSinSesion>} />
        <Route path="/crear-cuenta" element={<SoloSinSesion><CrearCuenta /></SoloSinSesion>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
