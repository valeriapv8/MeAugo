import { Prisma } from './generado/prisma/client.js';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export class ErrorApi extends Error {
  constructor(public estado: number, public codigo: string, mensaje: string) {
    super(mensaje);
  }
}

export const noEncontrado = () => new ErrorApi(404, 'NO_ENCONTRADO', 'El recurso no está disponible.');
export const prohibido = () => new ErrorApi(403, 'PROHIBIDO', 'No tienes permiso para esta operación.');
export const conflicto = (mensaje: string) => new ErrorApi(409, 'CONFLICTO', mensaje);
export const invalido = (mensaje: string) => new ErrorApi(400, 'ENTRADA_INVALIDA', mensaje);
export const sinSesion = () => new ErrorApi(401, 'SIN_SESION', 'Se requiere una sesión activa.');

export const manejarError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) { next(error); return; }
  if (error instanceof ErrorApi) {
    res.status(error.estado).json({ error: { codigo: error.codigo, mensaje: error.message } });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({ error: {
      codigo: 'ENTRADA_INVALIDA', mensaje: 'Revisa los datos de la solicitud.',
      campos: error.issues.map(issue => ({ campo: issue.path.join('.'), mensaje: issue.message })),
    } });
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') { manejarError(noEncontrado(), _req, res, next); return; }
    if (['P2002', 'P2003', 'P2014', 'P2034'].includes(error.code)) {
      manejarError(conflicto('El registro ya existe o cambió su relación con otros datos.'), _req, res, next);
      return;
    }
  }
  if (typeof error === 'object' && error && 'type' in error) {
    if (error.type === 'entity.parse.failed') { manejarError(invalido('JSON no válido.'), _req, res, next); return; }
    if (error.type === 'entity.too.large') {
      manejarError(new ErrorApi(413, 'LIMITE_EXCEDIDO', 'La solicitud supera el tamaño permitido.'), _req, res, next);
      return;
    }
  }
  console.error('Error interno en API');
  res.status(500).json({ error: { codigo: 'INTERNO', mensaje: 'No se pudo completar la operación.' } });
};
