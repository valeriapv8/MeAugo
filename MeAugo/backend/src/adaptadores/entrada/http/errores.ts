import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

import { ErrorApi, invalido } from '../../../dominio/errores.js';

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
