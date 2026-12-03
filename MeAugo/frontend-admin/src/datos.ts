export type Rol = 'ADMINISTRATIVO' | 'TECNICO';
export type Usuario = { id: string; nombre: string; email: string; rol: Rol; activo: boolean };
export type Sesion = { usuario: Usuario; csrfToken: string };
export type Pagina<T> = { datos: T[]; total: number; pagina: number; limite: number };
export type Localidad = { id: string; nombre: string; departamentoId?: string; municipioId?: string };
export type Municipio = Localidad & { departamento: Localidad };
export type Comunidad = Localidad & { municipio: Municipio };
export type Archivo = { id: string; mime: string; tamanio: number };
export type Galeria = { archivo: Archivo }[];
export type AnalisisDocumental = {
  id: string; titulo: string; periodo: string; resumen: string; resultados: string[];
};
export type TipoAgua = 'RIO' | 'ARROYO' | 'LAGO' | 'HUMEDAL';
export type EstadoCuerpo = 'ACTIVO' | 'INACTIVO';
export type EstadoAnalisis = 'PENDIENTE' | 'OBSERVADO' | 'PUBLICADO';
export type Cuerpo = {
  id: string; nombre: string; tipo: TipoAgua; descripcion: string; comunidadId: string; comunidad: Comunidad;
  latitud: number; longitud: number; estado: EstadoCuerpo; archivos: Galeria; analisis: Analisis[];
  analisisDocumentales: AnalisisDocumental[];
};
export type Salida = {
  id: string; descripcion: string; fechaInicio: string; fechaFinal: string; administrativo: Localidad;
  tecnicos: { tecnico: Localidad & { activo: boolean } }[];
  cuerpos: { cuerpo: Pick<Cuerpo, 'id' | 'nombre' | 'tipo' | 'latitud' | 'longitud'> }[];
  _count: { analisis: number };
};
export type Analisis = {
  id: string; salidaId: string; estado: EstadoAnalisis; observaciones: string; fechaMuestreo: string; comentarioRevision: string | null;
  tecnico: Localidad; cuerpo: Localidad & { tipo: TipoAgua }; publicadoPor: Localidad | null; publicadoEn: string | null;
  turbidez: { ntu: number; clasificacion: string } | null;
  caudal: { ancho: number; profundidad: number; velocidad: number; area: number; caudal: number } | null;
  complementarios: { ph: number | null; oxigenoDisuelto: number | null; temperatura: number | null } | null;
  archivos: Galeria;
};
export type Articulo = {
  id: string; titulo: string; resumen: string; contenido: string; cuerpoId: string | null; publicadoEn: string | null;
  cuerpo: Localidad | null;
};
export type Indicadores = {
  cuerpos: number; salidas: number; tecnicos: number; comunidades: number; articulos: number;
  analisis: Partial<Record<EstadoAnalisis, number>>;
  documentales: number;
};
export type Reporte = Comunidad & {
  resumen: { cuerpos: number; totalAnalisis: number; publicados: number; ultimoMuestreo: string | null };
};
export type Filtros = Record<string, string | number | undefined>;

export const tipos: Record<TipoAgua, string> = { RIO: 'Río', ARROYO: 'Arroyo', LAGO: 'Lago', HUMEDAL: 'Humedal' };
export const estados: Record<EstadoAnalisis, string> = { PENDIENTE: 'Pendiente', OBSERVADO: 'Observado', PUBLICADO: 'Publicado' };
export const claridad: Record<string, string> = {
  MUY_CLARA: 'Muy clara', CLARA: 'Clara', LIGERAMENTE_TURBIA: 'Ligeramente turbia', TURBIA: 'Turbia', MUY_TURBIA: 'Muy turbia',
};
export const roles: Record<Rol, string> = { ADMINISTRATIVO: 'Administrativo', TECNICO: 'Técnico' };
const fechaCorta = new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeZone: 'UTC' });
export const fecha = (valor: string) => fechaCorta.format(new Date(valor));
export const numero = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 4 });
export const avisoPotabilidad = 'Determinar si el agua es apta para consumo requiere análisis adicionales y criterios sanitarios aplicables.';

export class ErrorApi extends Error {
  constructor(public estado: number, mensaje: string) { super(mensaje); }
}

export async function api<T>(ruta: string, opciones: RequestInit = {}, csrfToken?: string): Promise<T> {
  const headers = new Headers(opciones.headers);
  if (typeof opciones.body === 'string') headers.set('content-type', 'application/json');
  if (csrfToken) headers.set('x-csrf-token', csrfToken);
  const respuesta = await fetch(ruta.startsWith('/media') ? ruta : '/api/v1' + ruta, { ...opciones, headers, credentials: 'same-origin' });
  if (!respuesta.ok) {
    const datos = await respuesta.json().catch(() => ({ error: { mensaje: 'No se pudo completar la solicitud.' } }));
    const campos = datos.error?.campos as { campo: string; mensaje: string }[] | undefined;
    const detalle = campos?.map(campo => campo.campo ? campo.campo + ' · ' + campo.mensaje : campo.mensaje).join(' ');
    throw new ErrorApi(respuesta.status, detalle || datos.error?.mensaje || 'No se pudo completar la solicitud.');
  }
  if (respuesta.status === 204) return undefined as T;
  return respuesta.json() as Promise<T>;
}

export function consulta<T>(ruta: string, filtros: Filtros = {}, signal?: AbortSignal) {
  const params = new URLSearchParams();
  for (const [campo, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== '') params.set(campo, String(valor));
  }
  return api<T>(ruta + (params.size ? '?' + params.toString() : ''), { signal });
}

export async function opciones<T>(ruta: string, filtros: Filtros, signal: AbortSignal) {
  const datos: T[] = [];
  let pagina = 1;
  for (;;) {
    const respuesta = await consulta<Pagina<T>>(ruta, { ...filtros, limite: 100, pagina }, signal);
    datos.push(...respuesta.datos);
    if (datos.length >= respuesta.total || respuesta.datos.length < respuesta.limite) return datos;
    pagina += 1;
  }
}
