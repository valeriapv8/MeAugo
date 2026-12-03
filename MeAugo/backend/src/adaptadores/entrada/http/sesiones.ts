import type { Request, RequestHandler, Response } from 'express';
import type { crearCasosDeSesion } from '../../../aplicacion/casos-uso/sesiones.js';
import type { SesionActiva } from '../../../aplicacion/puertos/sesiones.js';
import { prohibido, sinSesion } from '../../../dominio/errores.js';
import { rolPermitido, type Rol } from '../../../dominio/reglas.js';
import { compararSecreto } from '../../salida/seguridad/sesiones.js';
import { login } from './validaciones.js';

const cookie = 'meaugo_sesion';

export function crearHttpSesiones(casos: ReturnType<typeof crearCasosDeSesion>, opciones: { segura: boolean; origenes: string[] }) {
  const cookieOpciones = { httpOnly: true, secure: opciones.segura, sameSite: 'lax' as const, path: '/' };

  function validarOrigen(req: Request) {
    const origen = req.get('origin');
    if (!origen || !opciones.origenes.includes(origen)) throw prohibido();
  }

  function validarCsrf(req: Request, sesion: SesionActiva) {
    validarOrigen(req);
    if (!compararSecreto(req.get('x-csrf-token'), casos.csrf(sesion.id))) throw prohibido();
  }

  async function leerSesion(req: Request) {
    const token: unknown = req.cookies?.[cookie];
    return typeof token === 'string' ? casos.leer(token) : null;
  }

  async function exigirSesion(req: Request) {
    const sesion = await leerSesion(req);
    if (!sesion) throw sinSesion();
    return sesion;
  }

  function proteger(...roles: Rol[]): RequestHandler {
    return async (req, res, next) => {
      const sesion = await exigirSesion(req);
      if (roles.length && !rolPermitido(sesion.usuario.rol, roles)) throw prohibido();
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) validarCsrf(req, sesion);
      res.locals.sesion = sesion;
      res.set('Cache-Control', 'no-store');
      next();
    };
  }

  const sesionActual = (res: Response) => res.locals.sesion as SesionActiva;

  const iniciarSesion: RequestHandler = async (req, res) => {
    validarOrigen(req);
    const datos = login.parse(req.body);
    const { usuario, token, csrfToken } = await casos.iniciar(datos.email, datos.clave);
    res.cookie(cookie, token, { ...cookieOpciones, maxAge: casos.duracion * 1000 })
      .set('Cache-Control', 'no-store').json({ usuario, csrfToken });
  };

  const mostrarSesion: RequestHandler = (_req, res) => {
    const sesion = sesionActual(res);
    res.json({ usuario: sesion.usuario, csrfToken: casos.csrf(sesion.id) });
  };

  const cerrarSesion: RequestHandler = async (_req, res) => {
    await casos.cerrar(sesionActual(res).id);
    res.clearCookie(cookie, cookieOpciones).status(204).end();
  };

  return { validarCsrf, leerSesion, exigirSesion, proteger, sesionActual, iniciarSesion, mostrarSesion, cerrarSesion };
}
