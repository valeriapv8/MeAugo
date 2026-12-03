import { crearCasosDeArchivos } from '../aplicacion/casos-uso/archivos.js';
import { crearCasosDeCampo } from '../aplicacion/casos-uso/campo.js';
import { crearCasosDeSesion } from '../aplicacion/casos-uso/sesiones.js';
import { crearHttpSesiones } from '../adaptadores/entrada/http/sesiones.js';
import { crearVerificadorArchivos } from '../adaptadores/salida/multimedia/archivos.js';
import { archivosPrisma } from '../adaptadores/salida/persistencia/archivos.js';
import * as campo from '../adaptadores/salida/persistencia/campo.js';
import * as catalogo from '../adaptadores/salida/persistencia/catalogos.js';
import { traducirErrorPrisma } from '../adaptadores/salida/persistencia/errores.js';
import { db } from '../adaptadores/salida/persistencia/prisma.js';
import * as publicaciones from '../adaptadores/salida/persistencia/publicaciones.js';
import { sesionesPrisma } from '../adaptadores/salida/persistencia/sesiones.js';
import { crearSeguridadSesiones } from '../adaptadores/salida/seguridad/sesiones.js';
import { ErrorApi } from '../dominio/errores.js';
import { config } from './entorno.js';

export function componer(verificar = crearVerificadorArchivos(config.FILES_URL, config.FILES_INTERNAL_SECRET)) {
  const seguridad = crearSeguridadSesiones(config.JWT_SECRET, config.CSRF_SECRET);
  const sesiones = crearCasosDeSesion(sesionesPrisma, seguridad);
  return {
    catalogo,
    publicaciones,
    muestreo: {
      listarSalidas: campo.listarSalidas, salidaPorId: campo.salidaPorId,
      listarAnalisis: campo.listarAnalisis, analisisPorId: campo.analisisPorId, historialPublico: campo.historialPublico,
      ...crearCasosDeCampo(campo.campoPrisma),
    },
    traducirErrorPrisma,
    sesiones: crearHttpSesiones(sesiones, { segura: config.COOKIE_SECURE, origenes: config.ALLOWED_ORIGINS }),
    archivos: crearCasosDeArchivos(archivosPrisma, verificar, config.ORPHAN_GRACE_HOURS),
    async salud() {
      try { await db.$queryRaw`SELECT 1`; }
      catch { throw new ErrorApi(503, 'NO_DISPONIBLE', 'La base de datos no está disponible.'); }
      return { estado: 'ok', postgres: 'ok' };
    },
  };
}
