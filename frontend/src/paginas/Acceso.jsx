import { Link } from 'react-router-dom';

// Marco compartido por las pantallas de iniciar sesión y crear cuenta
export default function Acceso({ titulo, subtitulo, children, pie }) {
  return (
    <main className="acceso contenedor">
      <aside className="acceso__afiche" aria-hidden="true">
        <svg viewBox="0 0 100 125" preserveAspectRatio="xMidYMin slice">
          <circle cx="74" cy="30" r="20" fill="#1D1B3A" fillOpacity=".14" />
          <circle cx="74" cy="30" r="29" fill="none" stroke="#1D1B3A" strokeOpacity=".25" strokeWidth="1.5" />
          <circle cx="74" cy="30" r="38" fill="none" stroke="#1D1B3A" strokeOpacity=".25" strokeWidth="1.5" />
        </svg>
        <p className="acceso__frase">Tus entradas, en un solo lugar.</p>
      </aside>
      <section className="acceso__formulario">
        <h1>{titulo}</h1>
        <p className="acceso__sub">{subtitulo}</p>
        {children}
        <p className="acceso__pie">{pie}</p>
      </section>
    </main>
  );
}

export const EnlaceAcceso = ({ a, texto }) => <Link to={a} className="enlace">{texto}</Link>;
