import type { ClasificacionTurbidez } from './generado/prisma/enums.js';
import { invalido } from './errors.js';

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
  return final >= inicio;
}

export function puedeModificarSalida(cantidadAnalisis: number) {
  return cantidadAnalisis === 0;
}

export function puedeRevisarAnalisis(estado: 'PENDIENTE' | 'OBSERVADO' | 'PUBLICADO') {
  return estado !== 'PUBLICADO';
}
