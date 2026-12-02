import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { api, rutas } from './api.controller.js';
import archivos from './archivos.controller.js';
import { config } from './config.js';
import { manejarError, noEncontrado } from './errors.js';
import { openApi } from './openapi.js';

const especificacion = openApi(rutas);

export function crearApp() {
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
  app.use(manejarError);
  return app;
}
