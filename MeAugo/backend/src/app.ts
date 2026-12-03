import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { crearApi } from './adaptadores/entrada/http/api.js';
import { crearApiArchivos } from './adaptadores/entrada/http/archivos.js';
import { config } from './configuracion/entorno.js';
import { manejarError } from './adaptadores/entrada/http/errores.js';
import { noEncontrado } from './dominio/errores.js';
import { componer } from './configuracion/composicion.js';
import { openApi } from './adaptadores/entrada/http/openapi.js';

export function crearApp(dependencias = componer()) {
  const { api, rutas } = crearApi(dependencias);
  const especificacion = openApi(rutas);
  const archivos = crearApiArchivos(dependencias.archivos, dependencias.sesiones, {
    secreto: config.FILES_INTERNAL_SECRET, limite: config.UPLOAD_MAX_BYTES,
  });
  const app = express();
  if (config.TRUST_PROXY) app.set('trust proxy', 1);
  app.use(helmet());
  app.use(express.json({ limit: '128kb' }), cookieParser());
  app.use('/internal/archivos', archivos);
  app.use('/api', cors({
    origin: (origen, callback) => callback(null, Boolean(origen && config.ALLOWED_ORIGINS.includes(origen))),
    credentials: true,
  }));
  app.use('/api/v1', rateLimit({
    windowMs: 60_000, limit: 500, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: { codigo: 'LIMITE_EXCEDIDO', mensaje: 'Demasiadas solicitudes. Intenta más tarde.' } },
  }));
  app.get('/api/v1/openapi.json', (_req, res) => res.json(especificacion));
  app.use('/api/v1/documentacion', helmet.contentSecurityPolicy({
    directives: { scriptSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'] },
  }), swaggerUi.serve, swaggerUi.setup(especificacion, { swaggerOptions: { persistAuthorization: false } }));
  app.use('/api/v1', api);
  app.use((_req, _res, next) => next(noEncontrado()));
  const responderError: ErrorRequestHandler = (error, req, res, next) =>
    manejarError(dependencias.traducirErrorPrisma(error), req, res, next);
  app.use(responderError);
  return app;
}
