import { useRef, useState } from 'react';
import { llamarApi } from '../api.js';
import { useSesion } from '../sesion.jsx';
import { fechaCorta } from '../formato.js';

const titulos = {
  valida: 'Entrada válida',
  usada: 'Esta entrada ya fue usada',
  anulada: 'Esta entrada fue anulada',
  ajena: 'Entrada de otro organizador',
  no_existe: 'Código no encontrado',
  formato: 'Revisá el código',
};

export default function ValidarEntradas() {
  const { token } = useSesion();
  const [codigo, setCodigo] = useState('');
  const [resultado, setResultado] = useState(null);
  const [validando, setValidando] = useState(false);
  const campo = useRef(null);

  // Agrega los guiones mientras se escribe: TQ7K4M92XP → TQ-7K4M-92XP
  function cambiar(valor) {
    const limpio = valor.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    setCodigo([limpio.slice(0, 2), limpio.slice(2, 6), limpio.slice(6)].filter(Boolean).join('-'));
  }

  async function validar(evento) {
    evento.preventDefault();
    setValidando(true);
    try {
      const datos = await llamarApi('/organizador/validar', { metodo: 'POST', datos: { codigo }, token });
      setResultado(datos);
    } catch (fallo) {
      setResultado({ resultado: fallo.datos?.resultado || 'formato', mensaje: fallo.message, entrada: fallo.datos?.entrada });
    }
    setValidando(false);
    setCodigo('');
    campo.current?.focus();
  }

  const exito = resultado?.resultado === 'valida';

  return (
    <main className="contenedor panel validar">
      <div className="panel__titulo"><h1>Validar entradas</h1></div>
      <section className="hoja hoja--formulario">
        <form className="validar__formulario" onSubmit={validar}>
          <div className="campo">
            <label htmlFor="codigo">Código de la entrada</label>
            <input id="codigo" ref={campo} className="entrada entrada--alta validar__codigo" value={codigo} onChange={(e) => cambiar(e.target.value)} placeholder="TQ-XXXX-XXXX" autoComplete="off" autoFocus />
          </div>
          <button className="btn" disabled={codigo.length < 12 || validando}>{validando ? 'Validando...' : 'Validar'}</button>
        </form>
        <p className="texto-suave validar__ayuda">El código aparece debajo del QR de cada entrada.</p>
      </section>

      {resultado && (
        <section className={`hoja validar__resultado ${exito ? 'validar__resultado--exito' : 'validar__resultado--error'}`} role="status">
          <h2>{titulos[resultado.resultado] || resultado.mensaje}</h2>
          <p>{resultado.mensaje}</p>
          {resultado.entrada && (
            <dl className="validar__datos">
              <dt>Código</dt><dd>{resultado.entrada.codigo}</dd>
              <dt>Evento</dt><dd>{resultado.entrada.evento}</dd>
              <dt>Sector</dt><dd>{resultado.entrada.sector}</dd>
              <dt>A nombre de</dt><dd>{resultado.entrada.titular}</dd>
              {resultado.entrada.fecha_uso && <><dt>{exito ? 'Ingresó' : 'Se usó'}</dt><dd>{fechaCorta(resultado.entrada.fecha_uso)}</dd></>}
            </dl>
          )}
        </section>
      )}
    </main>
  );
}
