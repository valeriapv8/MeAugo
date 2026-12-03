import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fechaDocumental, type Analisis, type RegistroDocumental } from './datos';

type Punto = { fecha: string; valor: number; maximo?: number };
type Serie = { titulo: string; origen: string; datos: Punto[] };

function seriesDocumentales(registros: RegistroDocumental[]) {
  const series = new Map<string, Serie>();
  for (const registro of registros) {
    for (const medicion of registro.mediciones) {
      const { parametro, unidad, valor, maximo } = medicion;
      const clave = JSON.stringify([registro.sitio, parametro, unidad]);
      const serie = series.get(clave) ?? {
        titulo: parametro + (unidad ? ' (' + unidad + ')' : ''), origen: registro.sitio, datos: [],
      };
      serie.datos.push({ fecha: registro.fecha, valor, maximo });
      series.set(clave, serie);
    }
  }
  return [...series.values()];
}

export default function Graficos({ analisis, registros }: { analisis: Analisis[]; registros: RegistroDocumental[] }) {
  const medidasCampo = [
    { titulo: 'Turbidez (NTU)', valor: (item: Analisis) => item.turbidez?.ntu },
    { titulo: 'Caudal (m³/s)', valor: (item: Analisis) => item.caudal?.caudal },
  ];
  const series: Serie[] = medidasCampo.map(({ titulo, valor }) => ({
    titulo, origen: 'Muestreos de MeAugo', datos: analisis.flatMap(item => {
      const lectura = valor(item);
      return lectura != null ? [{ fecha: item.fechaMuestreo.slice(0, 10), valor: lectura }] : [];
    }),
  })).filter(serie => serie.datos.length > 0).concat(seriesDocumentales(registros));
  return <div className="graficos">{series.map(serie => {
    const datos = [...serie.datos].sort((a, b) => a.fecha.localeCompare(b.fecha)).map(punto => ({
      ...punto, fecha: fechaDocumental(punto.fecha),
    }));
    const conRango = datos.some(punto => punto.maximo !== undefined);
    return <figure className="panel grafico" key={serie.origen + serie.titulo}>
    <figcaption>{serie.titulo}<span className="grafico-origen">{serie.origen}{datos.length === 1 ? ' · 1 observación' : ''}</span></figcaption>
    <ResponsiveContainer width="100%" height={235} minWidth={0}>
      <LineChart data={datos} margin={{ top: 12, right: 20, left: 0, bottom: 6 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="#e2eef4" /><XAxis dataKey="fecha" tick={{ fontSize: 12 }} />
        <YAxis width={48} tick={{ fontSize: 12 }} domain={['auto', 'auto']} />
        <Tooltip />
        <Line type="linear" name={conRango ? 'Valor o límite inferior' : serie.titulo} dataKey="valor" stroke="#0284c7" strokeWidth={2} dot={{ r: 4 }} />
        {conRango && <Line type="linear" name="Límite superior" dataKey="maximo" stroke="#0d9488" strokeWidth={2} dot={{ r: 4 }} />}
      </LineChart>
    </ResponsiveContainer>
  </figure>;
  })}</div>;
}
