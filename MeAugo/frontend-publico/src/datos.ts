export type Pagina<T> = { datos: T[]; total: number; pagina: number; limite: number };
export type Localidad = { id: string; nombre: string };
export type Comunidad = Localidad & { municipio: Localidad & { departamento: Localidad } };
export type Archivo = { id: string; mime: string };
export type Galeria = { archivo: Archivo }[];
export type Analisis = {
  id: string; fechaMuestreo: string; observaciones: string; publicadoEn: string;
  turbidez: { ntu: number; clasificacion: string } | null;
  caudal: { ancho: number; profundidad: number; velocidad: number; area: number; caudal: number } | null;
  complementarios: { ph: number | null; oxigenoDisuelto: number | null; temperatura: number | null } | null;
  archivos: Galeria;
};
export type AnalisisDocumental = {
  id: string; titulo: string; periodo: string; resumen: string; resultados: string[]; registros: RegistroDocumental[];
};
export type MedicionDocumental = { parametro: string; unidad: string; valor: number; maximo?: number };
export type RegistroDocumental = {
  fecha: string; sitio: string; tipo: 'Campo' | 'Campaña' | 'Observación satelital' | 'Informe';
  detalle: string; mediciones: MedicionDocumental[];
};
export type Cuerpo = {
  id: string; nombre: string; tipo: string; descripcion: string; comunidad: Comunidad;
  latitud: number; longitud: number; archivos: Galeria; analisis: Analisis[];
  analisisDocumentales: AnalisisDocumental[];
};
export type Articulo = {
  id: string; titulo: string; resumen: string; contenido: string; publicadoEn: string;
  cuerpo: { id: string; nombre: string } | null;
};
export type Resumen = { cuerpos: number; analisis: number; comunidades: number; documentales: number };
export type Filtros = Record<string, number | string | undefined>;

export const tipos: Record<string, string> = { RIO: 'Río', ARROYO: 'Arroyo', LAGO: 'Lago', HUMEDAL: 'Humedal' };
export const turbidez: Record<string, string> = {
  MUY_CLARA: 'Muy clara', CLARA: 'Clara', LIGERAMENTE_TURBIA: 'Ligeramente turbia', TURBIA: 'Turbia', MUY_TURBIA: 'Muy turbia',
};
export const formatoNumero = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 4 });
export const formatoFecha = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeZone: 'UTC' });
export const fecha = (valor: string) => formatoFecha.format(new Date(valor));
const mesAnio = new Intl.DateTimeFormat('es-BO', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export function fechaDocumental(valor: string) {
  if (valor.length === 4) return valor;
  if (valor.length === 7) return mesAnio.format(new Date(valor + '-01'));
  return fecha(valor);
}

export async function consultar<T>(ruta: string, filtros: Filtros = {}, signal?: AbortSignal): Promise<T> {
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== '') params.set(clave, String(valor));
  }
  const consulta = params.size ? '?' + params.toString() : '';
  const servicio = await fetch('/api/v1/publico' + ruta + consulta, { signal });
  if (!servicio.ok) throw new Error(servicio.status === 404 ? 'El recurso solicitado no está disponible.' : 'No se pudo consultar la información.');
  return servicio.json() as Promise<T>;
}

export async function consultarTodas<T>(ruta: string, filtros: Filtros, signal: AbortSignal) {
  const datos: T[] = [];
  let pagina = 1;
  for (;;) {
    const respuesta = await consultar<Pagina<T>>(ruta, { ...filtros, pagina, limite: 100 }, signal);
    datos.push(...respuesta.datos);
    if (datos.length >= respuesta.total || respuesta.datos.length < respuesta.limite) return datos;
    pagina += 1;
  }
}
