import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

// Código QR de una entrada, dibujado como SVG
export default function CodigoQR({ texto }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    QRCode.toString(texto, { type: 'svg', margin: 0, color: { dark: '#1D1B3A', light: '#FFFFFF' } }).then(setSvg);
  }, [texto]);
  return <div className="qr" role="img" aria-label={`Código QR de la entrada ${texto}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}
