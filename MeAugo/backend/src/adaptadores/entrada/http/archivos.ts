import { Router } from 'express';
import { z } from 'zod';
import type { crearCasosDeArchivos } from '../../../aplicacion/casos-uso/archivos.js';
import { prohibido } from '../../../dominio/errores.js';
import { compararSecreto } from '../../salida/seguridad/sesiones.js';
import type { crearHttpSesiones } from './sesiones.js';
import { destino, id, mimes } from './validaciones.js';

export function crearApiArchivos(casos: ReturnType<typeof crearCasosDeArchivos>, sesion: ReturnType<typeof crearHttpSesiones>,
  opciones: { secreto: string; limite: number }) {
  const metadata = z.strictObject({ id, destino, mime: mimes, tamanio: z.number().int().min(1).max(opciones.limite) });
  const router = Router();

  router.use((req, _res, next) => {
    if (!compararSecreto(req.get('x-meaugo-interno'), opciones.secreto)) throw prohibido();
    next();
  });
  router.post('/autorizar-carga', async (req, res) => {
    const datos = z.strictObject({ destino }).parse(req.body);
    const acceso = await sesion.exigirSesion(req);
    sesion.validarCsrf(req, acceso);
    casos.autorizarCarga(datos.destino, acceso.usuario);
    res.status(204).end();
  });
  router.post('/registrar', async (req, res) => {
    const datos = metadata.parse(req.body);
    const acceso = await sesion.exigirSesion(req);
    sesion.validarCsrf(req, acceso);
    await casos.registrar(datos, acceso.usuario);
    res.status(201).end();
  });
  router.get('/:id', async (req, res) => {
    res.json(await casos.consultar(id.parse(req.params.id), async () => (await sesion.leerSesion(req))?.usuario));
  });
  router.delete('/:id/huerfano', async (req, res) => {
    res.json(await casos.eliminarSiHuerfano(id.parse(req.params.id)));
  });

  return router;
}
