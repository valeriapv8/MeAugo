import { Prisma } from '../../../generado/prisma/client.js';
import { conflicto, noEncontrado } from '../../../dominio/errores.js';

export function traducirErrorPrisma(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return error;
  if (error.code === 'P2025') return noEncontrado();
  if (['P2002', 'P2003', 'P2014', 'P2034'].includes(error.code)) {
    return conflicto('El registro ya existe o cambió su relación con otros datos.');
  }
  return error;
}
