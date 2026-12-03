import type { EstadoAnalisis } from '../../dominio/reglas.js';

export type DestinoArchivo = 'GALERIA' | 'MUESTREO';
export type MimeArchivo = 'image/jpeg' | 'image/png' | 'image/webp' | 'video/mp4' | 'video/webm';
export type MetadatosArchivo = { id: string; destino: DestinoArchivo; mime: MimeArchivo; tamanio: number };

export interface RepositorioArchivos {
  registrar(datos: MetadatosArchivo, usuarioId: string): Promise<void>;
  buscar(id: string): Promise<{
    mime: string; tamanio: number; usuarioId: string;
    galeria: { activa: boolean } | null;
    muestreo: { estado: EstadoAnalisis; cuerpoActivo: boolean; tecnicoId: string } | null;
  } | null>;
  eliminarSiHuerfano(id: string, anteriorA: Date): Promise<boolean>;
}

export type VerificarArchivo = (id: string, tamanio: number) => Promise<boolean>;
