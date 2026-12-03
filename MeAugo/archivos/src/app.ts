import { randomUUID, timingSafeEqual } from 'node:crypto';
import { constants } from 'node:fs';
import { access, mkdir, opendir, rename, stat, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import express, { type ErrorRequestHandler, type Request } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { z } from 'zod';
import { formatos, validarFirma } from './formatos.js';

export type Opciones = {
  uploads: string; backend: string; secreto: string; limite: number; graciaHoras: number;
};

const idArchivo = z.uuid();
const destinoArchivo = z.enum(['GALERIA', 'MUESTREO']);
const metadata = z.object({ mime: z.enum(formatos), tamanio: z.number().int().positive() });

class ErrorArchivos extends Error {
  constructor(public estado: number, public codigo: string, mensaje: string) { super(mensaje); }
}

async function quitar(ruta: string) {
  try { await unlink(ruta); } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export async function crearServicio(opciones: Opciones) {
  const base = resolve(opciones.uploads);
  const pendientes = join(base, '.pendientes');
  await mkdir(pendientes, { recursive: true, mode: 0o700 });
  await access(base, constants.W_OK);
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  const cargar = multer({
    storage: multer.diskStorage({
      destination: pendientes,
      filename: (_req, _archivo, callback) => callback(null, randomUUID()),
    }),
    limits: { fileSize: opciones.limite, files: 1, fields: 0, parts: 2 },
    fileFilter: (_req, archivo, callback) => {
      if (formatos.some(formato => formato === archivo.mimetype)) callback(null, true);
      else callback(new ErrorArchivos(415, 'FORMATO_INVALIDO', 'Tipo de archivo no admitido.'));
    },
  }).single('archivo');

  async function consultarBackend(ruta: string, metodo: string, req?: Request, datos?: object) {
    const headers: Record<string, string> = { 'x-meaugo-interno': opciones.secreto };
    for (const nombre of ['cookie', 'origin', 'x-csrf-token']) {
      const valor = req?.get(nombre);
      if (valor) headers[nombre] = valor;
    }
    if (datos) headers['content-type'] = 'application/json';
    let respuesta: globalThis.Response;
    try {
      respuesta = await fetch(new URL('/internal/archivos' + ruta, opciones.backend), {
        method: metodo, headers, body: datos ? JSON.stringify(datos) : undefined, signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ErrorArchivos(503, 'NO_DISPONIBLE', 'El servicio de autorización no está disponible.');
    }
    if (!respuesta.ok) {
      await respuesta.body?.cancel();
      if (respuesta.status === 404) throw new ErrorArchivos(404, 'NO_ENCONTRADO', 'El archivo no está disponible.');
      if (respuesta.status === 401) throw new ErrorArchivos(401, 'SIN_SESION', 'Se requiere una sesión activa.');
      if (respuesta.status === 403) throw new ErrorArchivos(403, 'PROHIBIDO', 'No tienes permiso para esta operación.');
      throw new ErrorArchivos(503, 'NO_DISPONIBLE', 'El servicio de autorización no completó la operación.');
    }
    return respuesta;
  }

  app.get('/salud', async (_req, res) => {
    await access(base, constants.R_OK | constants.W_OK);
    res.json({ estado: 'ok', almacenamiento: 'ok' });
  });

  app.head('/internal/almacenamiento/:id', async (req, res) => {
    const entregado = Buffer.from(req.get('x-meaugo-interno') ?? '');
    const esperado = Buffer.from(opciones.secreto);
    if (entregado.length !== esperado.length || !timingSafeEqual(entregado, esperado)) {
      throw new ErrorArchivos(403, 'PROHIBIDO', 'No tienes permiso para esta operación.');
    }
    const archivo = join(base, idArchivo.parse(req.params.id));
    try {
      const datos = await stat(archivo);
      if (datos.isFile()) {
        res.set('X-Meaugo-Tamanio', String(datos.size)).status(204).end();
        return;
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    throw new ErrorArchivos(404, 'NO_ENCONTRADO', 'El archivo no está disponible.');
  });

  app.use('/media', (_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  app.post('/media', async (req, res, next) => {
    const consulta = z.strictObject({ destino: destinoArchivo }).parse(req.query);
    await consultarBackend('/autorizar-carga', 'POST', req, consulta);
    next();
  }, cargar, async (req, res) => {
    const archivo = req.file;
    if (!archivo) throw new ErrorArchivos(400, 'ARCHIVO_REQUERIDO', 'Adjunta un archivo.');
    const destino = destinoArchivo.parse(req.query.destino);
    try {
      if (!await validarFirma(archivo.path, archivo.mimetype)) {
        throw new ErrorArchivos(415, 'FORMATO_INVALIDO', 'El contenido no coincide con el formato declarado.');
      }
      const id = archivo.filename;
      await rename(archivo.path, join(base, id));
      const datos = { id, destino, mime: archivo.mimetype, tamanio: archivo.size };
      await consultarBackend('/registrar', 'POST', req, datos);
      res.status(201).json(datos);
    } finally {
      await quitar(archivo.path);
    }
  });

  app.get('/media/:id', async (req, res, next) => {
    const id = idArchivo.parse(req.params.id);
    const respuesta = await consultarBackend('/' + id, 'GET', req);
    const { mime } = metadata.parse(await respuesta.json());
    res.type(mime);
    res.sendFile(join(base, id), { cacheControl: false, lastModified: false }, error => {
      if (!error) return;
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        next(new ErrorArchivos(404, 'NO_ENCONTRADO', 'El archivo no está disponible.'));
        return;
      }
      next(error);
    });
  });

  app.use((_req, _res, next) => next(new ErrorArchivos(404, 'NO_ENCONTRADO', 'Recurso no disponible.')));
  const manejarError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) { next(error); return; }
    let normalizado = error;
    if (error instanceof multer.MulterError) {
      normalizado = error.code === 'LIMIT_FILE_SIZE'
        ? new ErrorArchivos(413, 'LIMITE_EXCEDIDO', 'El archivo supera el tamaño permitido.')
        : new ErrorArchivos(400, 'ENTRADA_INVALIDA', 'El envío debe contener un solo archivo.');
    } else if (error instanceof z.ZodError) {
      normalizado = new ErrorArchivos(400, 'ENTRADA_INVALIDA', 'La solicitud contiene datos inválidos.');
    } else if (error?.status === 416) {
      normalizado = new ErrorArchivos(416, 'RANGO_INVALIDO', 'El rango solicitado no está disponible.');
    }
    if (!(normalizado instanceof ErrorArchivos)) {
      console.error('Error interno en servicio multimedia');
      normalizado = new ErrorArchivos(500, 'INTERNO', 'No se pudo completar la operación.');
    }
    res.status(normalizado.estado).json({ error: { codigo: normalizado.codigo, mensaje: normalizado.message } });
  };
  app.use(manejarError);

  async function limpiarHuerfanos() {
    const umbral = Date.now() - opciones.graciaHoras * 3600_000;
    for (const directorio of [pendientes, base]) {
      for await (const entrada of await opendir(directorio)) {
        if (!entrada.isFile() || !idArchivo.safeParse(entrada.name).success) continue;
        const ruta = join(directorio, entrada.name);
        const datos = await stat(ruta).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error;
        });
        if (!datos || datos.mtimeMs >= umbral) continue;
        if (directorio === base) {
          const respuesta = await consultarBackend('/' + entrada.name + '/huerfano', 'DELETE');
          if (!z.object({ eliminar: z.boolean() }).parse(await respuesta.json()).eliminar) continue;
        }
        await quitar(ruta);
      }
    }
  }

  return { app, limpiarHuerfanos };
}
