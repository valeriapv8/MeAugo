import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fecha, type Analisis } from './datos';

export default function Graficos({ analisis }: { analisis: Analisis[] }) {
  const datos = [...analisis].reverse().map(item => ({ fecha: fecha(item.fechaMuestreo), turbidez: item.turbidez?.ntu, caudal: item.caudal?.caudal }));
  const series = [
    { clave: 'turbidez', titulo: 'Turbidez (NTU)', color: '#0284c7' },
    { clave: 'caudal', titulo: 'Caudal (m³/s)', color: '#0d9488' },
  ];
  return <div className="graficos">{series.map(serie => <figure className="panel grafico" key={serie.clave}>
    <figcaption>{serie.titulo}</figcaption>
    <ResponsiveContainer width="100%" height={235} minWidth={0}>
      <LineChart data={datos} margin={{ top: 12, right: 20, left: 0, bottom: 6 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="#e2eef4" /><XAxis dataKey="fecha" tick={{ fontSize: 12 }} /><YAxis width={43} tick={{ fontSize: 12 }} />
        <Tooltip /><Line type="linear" name={serie.titulo} dataKey={serie.clave} stroke={serie.color} strokeWidth={2} />
      </LineChart>
    </ResponsiveContainer>
  </figure>)}</div>;
}
