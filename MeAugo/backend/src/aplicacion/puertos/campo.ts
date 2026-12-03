import type { ClasificacionTurbidez, EstadoAnalisis } from '../../dominio/reglas.js';

export type DatosSalida = {
  fechaInicio: string;
  fechaFinal: string;
  descripcion: string;
  tecnicos: string[];
  cuerpos: string[];
};

export type DatosMuestreo = {
  salidaId: string;
  cuerpoId: string;
  fechaMuestreo: string;
  observaciones: string;
  turbidez: number;
  caudal: { ancho: number; profundidad: number; velocidad: number };
  complementarios?: { ph?: number; oxigenoDisuelto?: number; temperatura?: number };
  archivos: string[];
};

export type MuestreoCalculado = Omit<DatosMuestreo, 'caudal'> & {
  clasificacion: ClasificacionTurbidez;
  caudal: DatosMuestreo['caudal'] & { area: number; caudal: number };
};

export type RevisionMuestreo = { estado: 'OBSERVADO'; comentario: string } |
  { estado: 'PUBLICADO'; comentario?: string };

export interface OperacionesCampo<Salida, Analisis> {
  contarMuestreosConBloqueo(id: string): Promise<number>;
  asignacionesValidas(tecnicos: string[], cuerpos: string[]): Promise<boolean>;
  guardarSalida(datos: DatosSalida, actorId: string, id?: string): Promise<Salida>;
  eliminarSalida(id: string, actorId: string): Promise<void>;
  tecnicoAsignado(salidaId: string, cuerpoId: string, tecnicoId: string): Promise<boolean>;
  validarEvidencias(archivos: string[], tecnicoId: string): Promise<void>;
  guardarMuestreo(datos: MuestreoCalculado, tecnicoId: string): Promise<Analisis>;
  estadoMuestreo(id: string): Promise<EstadoAnalisis | null>;
  guardarRevision(id: string, anterior: EstadoAnalisis, revision: RevisionMuestreo, actorId: string): Promise<Analisis | null>;
}

export interface RepositorioCampo<Salida, Analisis> {
  enTransaccion<T>(ejecutar: (operaciones: OperacionesCampo<Salida, Analisis>) => Promise<T>): Promise<T>;
}
