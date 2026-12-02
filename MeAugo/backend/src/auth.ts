import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { Rol } from './generado/prisma/enums.js';
import { config } from './config.js';
import { db } from './repositories.js';
import { ErrorApi, prohibido, sinSesion } from './errors.js';
import { login } from './schemas.js';

const cookie = 'meaugo_sesion';
const duracion = 8 * 60 * 60;
const cookieOpciones = { httpOnly: true, secure: config.COOKIE_SECURE, sameSite: 'lax' as const, path: '/' };
const hashFicticio = bcrypt.hash(randomBytes(24).toString('hex'), 12);
const credencialesSesion = z.object({ sub: z.uuid(), jti: z.uuid() });
const publico = { id: true, nombre: true, email: true, rol: true, activo: true } as const;

export type UsuarioSesion = { id: string; nombre: string; email: string; rol: Rol; activo: boolean };
export type SesionActiva = { id: string; usuario: UsuarioSesion };

export function compararSecreto(actual: string | undefined, esperado: string): boolean {
  if (!actual) return false;
  const bytes = Buffer.from(actual);
  const referencia = Buffer.from(esperado);
  return bytes.length === referencia.length && timingSafeEqual(bytes, referencia);
}

export function rolPermitido(rol: Rol, habilitados: Rol[]) {
  return habilitados.includes(rol);
}

export function usuarioActivo(usuario: { activo: boolean }) {
  return usuario.activo;
}

function csrf(idSesion: string) {
  return createHmac('sha256', config.CSRF_SECRET).update(idSesion).digest('base64url');
}

export function validarOrigen(req: Request) {
  const origen = req.get('origin');
  if (!origen || !config.ALLOWED_ORIGINS.includes(origen)) throw prohibido();
}

export function validarCsrf(req: Request, sesion: SesionActiva) {
  validarOrigen(req);
  if (!compararSecreto(req.get('x-csrf-token'), csrf(sesion.id))) throw prohibido();
}

export async function leerSesion(req: Request): Promise<SesionActiva | null> {
  const token: unknown = req.cookies?.[cookie];
  if (typeof token !== 'string') return null;
  let claims: unknown;
  try {
    claims = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'], issuer: 'meaugo' });
  } catch {
    return null;
  }
  const parsed = credencialesSesion.safeParse(claims);
  if (!parsed.success) return null;
  const sesion = await db.sesion.findUnique({
    where: { id: parsed.data.jti }, include: { usuario: { select: publico } },
  });
  if (!sesion || sesion.usuarioId !== parsed.data.sub || sesion.expira <= new Date() || !usuarioActivo(sesion.usuario)) return null;
  return { id: sesion.id, usuario: sesion.usuario };
}

export async function exigirSesion(req: Request) {
  const sesion = await leerSesion(req);
  if (!sesion) throw sinSesion();
  return sesion;
}

export function proteger(...roles: Rol[]): RequestHandler {
  return async (req, res, next) => {
    const sesion = await exigirSesion(req);
    if (roles.length && !rolPermitido(sesion.usuario.rol, roles)) throw prohibido();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) validarCsrf(req, sesion);
    res.locals.sesion = sesion;
    res.set('Cache-Control', 'no-store');
    next();
  };
}

export function sesionActual(res: Response): SesionActiva {
  return res.locals.sesion as SesionActiva;
}

export const iniciarSesion: RequestHandler = async (req, res) => {
  validarOrigen(req);
  const datos = login.parse(req.body);
  const usuario = await db.usuario.findUnique({
    where: { email: datos.email }, select: { ...publico, claveHash: true },
  });
  const coincide = await bcrypt.compare(datos.clave, usuario?.claveHash ?? await hashFicticio);
  if (!coincide || !usuario || !usuarioActivo(usuario)) {
    throw new ErrorApi(401, 'CREDENCIALES_INVALIDAS', 'Las credenciales no son válidas.');
  }
  const ahora = new Date();
  const expira = new Date(ahora.getTime() + duracion * 1000);
  const sesion = await db.$transaction(async tx => {
    await tx.sesion.deleteMany({ where: { usuarioId: usuario.id, expira: { lte: ahora } } });
    return tx.sesion.create({ data: { usuarioId: usuario.id, expira } });
  });
  const token = jwt.sign({}, config.JWT_SECRET, {
    algorithm: 'HS256', expiresIn: duracion, issuer: 'meaugo', subject: usuario.id, jwtid: sesion.id,
  });
  res.cookie(cookie, token, { ...cookieOpciones, maxAge: duracion * 1000 })
    .set('Cache-Control', 'no-store')
    .json({
      usuario: { id: usuario.id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol, activo: usuario.activo },
      csrfToken: csrf(sesion.id),
    });
};

export const mostrarSesion: RequestHandler = (_req, res) => {
  const sesion = sesionActual(res);
  res.json({ usuario: sesion.usuario, csrfToken: csrf(sesion.id) });
};

export const cerrarSesion: RequestHandler = async (_req, res) => {
  await db.sesion.deleteMany({ where: { id: sesionActual(res).id } });
  res.clearCookie(cookie, cookieOpciones).status(204).end();
};
