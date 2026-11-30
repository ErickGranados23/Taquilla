// Campo de formulario con su etiqueta y el mensaje de error debajo
export default function Campo({ etiqueta, nombre, error, ayuda, ...propiedades }) {
  return (
    <div className={`campo${error ? ' campo--error' : ''}`}>
      <label htmlFor={nombre}>{etiqueta}</label>
      <input id={nombre} name={nombre} aria-invalid={Boolean(error)} aria-describedby={`${nombre}-nota`} {...propiedades} />
      {(error || ayuda) && <p id={`${nombre}-nota`} className="campo__nota">{error || ayuda}</p>}
    </div>
  );
}
