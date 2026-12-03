import type { UsuarioSesion } from '../../dominio/reglas.js';

export type SesionActiva = { id: string; usuario: UsuarioSesion };

export interface RepositorioSesiones {
  buscarUsuario(email: string): Promise<(UsuarioSesion & { claveHash: string }) | null>;
  crear(usuarioId: string, ahora: Date, expira: Date): Promise<{ id: string }>;
  buscar(id: string): Promise<(SesionActiva & { usuarioId: string; expira: Date }) | null>;
  eliminar(id: string): Promise<void>;
}

export interface SeguridadSesiones {
  verificarClave(clave: string, hash?: string): Promise<boolean>;
  firmar(usuarioId: string, sesionId: string, segundos: number): string;
  verificar(token: string): { usuarioId: string; sesionId: string } | null;
  csrf(sesionId: string): string;
}
