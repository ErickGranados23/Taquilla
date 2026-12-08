// Afiche del evento: color según la categoría y una forma decorativa
const claseCategoria = { Conciertos: 'concierto', Teatro: 'teatro', Deportes: 'deporte' };
const tintaOscura = { Conciertos: true, Teatro: false, Deportes: false };

function Forma({ tipo, oscura }) {
  const color = oscura ? '#1D1B3A' : '#FFFFFF';
  const linea = { fill: 'none', stroke: color, strokeOpacity: 0.28, strokeWidth: 2 };
  const relleno = { fill: color, fillOpacity: 0.14 };
  const formas = {
    sol: <><circle cx="72" cy="28" r="22" {...relleno} /><circle cx="72" cy="28" r="31" {...linea} /><circle cx="72" cy="28" r="40" {...linea} /></>,
    telon: <path d="M0 0h100v12c-12 0-14 30-25 30S62 12 50 12 37 42 25 42 12 12 0 12z" {...relleno} />,
    cancha: <><circle cx="50" cy="0" r="34" {...linea} /><path d="M0 0h100" {...linea} /><circle cx="50" cy="0" r="12" {...linea} /></>,
    ondas: <path d="M-5 30q15-14 30 0t30 0 30 0 30 0M-5 44q15-14 30 0t30 0 30 0 30 0M-5 58q15-14 30 0t30 0 30 0 30 0" {...linea} />,
    volcan: <><path d="M10 70L40 18h20l30 52z" {...relleno} /><path d="M44 12c2-6 10-6 12 0" {...linea} /></>,
    pista: <><path d="M-10 20h120M-10 32h120M-10 44h120" {...linea} /><path d="M70 10v44" {...linea} /></>,
  };
  return <svg viewBox="0 0 100 125" preserveAspectRatio={tipo === 'telon' ? 'none' : undefined} aria-hidden="true">{formas[tipo] || formas.sol}</svg>;
}

export default function Afiche({ evento, tamano = 'normal', conSubtitulo = true }) {
  return (
    <div className={`afiche afiche--${tamano} afiche--${claseCategoria[evento.categoria] || 'concierto'}`}>
      <Forma tipo={evento.forma} oscura={tintaOscura[evento.categoria] ?? true} />
      <div className="afiche__nombre">{evento.nombre}</div>
      {conSubtitulo && <div className="afiche__sub">{evento.subtitulo}</div>}
    </div>
  );
}
