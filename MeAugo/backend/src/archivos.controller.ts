import { Router } from 'express';
import { z } from 'zod';
import { compararSecreto, exigirSesion, leerSesion, validarCsrf } from './auth.js';
import { config } from './config.js';
import { noEncontrado, prohibido } from './errors.js';
import { db } from './repositories.js';
import { destino, id, mimes } from './schemas.js';

const metadata = z.strictObject({ id, destino, mime: mimes, tamanio: z.number().int().min(1).max(config.UPLOAD_MAX_BYTES) });
const router = Router();

router.use((req, _res, next) => {
  if (!compararSecreto(req.get('x-meaugo-interno'), config.FILES_INTERNAL_SECRET)) throw prohibido();
  next();
});

router.post('/autorizar-carga', async (req, res) => {
  const datos = z.strictObject({ destino }).parse(req.body);
  const sesion = await exigirSesion(req);
  validarCsrf(req, sesion);
  if ((datos.destino === 'GALERIA') !== (sesion.usuario.rol === 'ADMINISTRATIVO')) throw prohibido();
  res.status(204).end();
});

router.post('/registrar', async (req, res) => {
  const datos = metadata.parse(req.body);
  const sesion = await exigirSesion(req);
  validarCsrf(req, sesion);
  if ((datos.destino === 'GALERIA') !== (sesion.usuario.rol === 'ADMINISTRATIVO')) throw prohibido();
  await db.archivo.create({ data: { ...datos, usuarioId: sesion.usuario.id } });
  res.status(201).end();
});

router.get('/:id', async (req, res) => {
  const archivo = await db.archivo.findUnique({
    where: { id: id.parse(req.params.id) },
    include: {
      cuerpo: { select: { cuerpo: { select: { estado: true } } } },
      analisis: { select: { analisis: { select: { estado: true, tecnicoId: true, cuerpo: { select: { estado: true } } } } } },
    },
  });
  if (!archivo) throw noEncontrado();
  const muestreo = archivo.analisis?.analisis;
  const esPublico = archivo.cuerpo?.cuerpo.estado === 'ACTIVO'
    || (muestreo?.estado === 'PUBLICADO' && muestreo.cuerpo.estado === 'ACTIVO');
  if (!esPublico) {
    const sesion = await leerSesion(req);
    const permitido = sesion && (
      (sesion.usuario.rol === 'ADMINISTRATIVO' && (archivo.cuerpo || muestreo))
      || sesion.usuario.id === (muestreo?.tecnicoId ?? archivo.usuarioId)
    );
    if (!permitido) throw noEncontrado();
  }
  res.json({ mime: archivo.mime, tamanio: archivo.tamanio });
});

router.delete('/:id/huerfano', async (req, res) => {
  const archivoId = id.parse(req.params.id);
  const umbral = new Date(Date.now() - config.ORPHAN_GRACE_HOURS * 3600_000);
  const { count } = await db.archivo.deleteMany({ where: {
    id: archivoId, registrado: { lt: umbral }, analisis: { is: null }, cuerpo: { is: null },
  } });
  const existe = count === 0 && await db.archivo.findUnique({ where: { id: archivoId }, select: { id: true } });
  res.json({ eliminar: !existe });
});

export default router;
