import { invalido } from './errores.js';

export const roles = ['ADMINISTRATIVO', 'TECNICO'] as const;
export type Rol = (typeof roles)[number];
export type UsuarioSesion = { id: string; nombre: string; email: string; rol: Rol; activo: boolean };
export type EstadoAnalisis = 'PENDIENTE' | 'OBSERVADO' | 'PUBLICADO';
export type ClasificacionTurbidez = 'MUY_CLARA' | 'CLARA' | 'LIGERAMENTE_TURBIA' | 'TURBIA' | 'MUY_TURBIA';

export function rolPermitido(rol: Rol, habilitados: Rol[]) {
  return habilitados.includes(rol);
}

export function usuarioActivo(usuario: { activo: boolean }) {
  return usuario.activo;
}

export function clasificarTurbidez(ntu: number): ClasificacionTurbidez {
  if (!Number.isFinite(ntu) || ntu < 0) throw invalido('La turbidez debe ser un número finito no negativo.');
  if (ntu < 1) return 'MUY_CLARA';
  if (ntu < 5) return 'CLARA';
  if (ntu < 10) return 'LIGERAMENTE_TURBIA';
  if (ntu <= 50) return 'TURBIA';
  return 'MUY_TURBIA';
}

export function calcularCaudal(ancho: number, profundidad: number, velocidad: number) {
  const area = ancho * profundidad;
  const caudal = area * velocidad;
  if (![ancho, profundidad, velocidad, area, caudal].every(Number.isFinite)
    || ancho <= 0 || profundidad <= 0 || velocidad < 0 || area <= 0) {
    throw invalido('Las dimensiones deben ser positivas, la velocidad no negativa y los resultados finitos.');
  }
  return { ancho, profundidad, velocidad, area, caudal };
}

export function validarFechas(inicio: string, final: string) {
  return [inicio, final].every(valor => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
    const fecha = new Date(valor);
    return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
  }) && final >= inicio;
}

export function puedeModificarSalida(cantidadAnalisis: number) {
  return cantidadAnalisis === 0;
}

export function puedeRevisarAnalisis(estado: EstadoAnalisis) {
  return estado !== 'PUBLICADO';
}
