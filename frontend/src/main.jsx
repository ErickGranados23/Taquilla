import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-sans/700.css';
import './estilos.css';
import { ProveedorSesion } from './sesion.jsx';
import App from './App.jsx';

ReactDOM.createRoot(document.getElementById('raiz')).render(
  <BrowserRouter>
    <ProveedorSesion>
      <App />
    </ProveedorSesion>
  </BrowserRouter>,
);
