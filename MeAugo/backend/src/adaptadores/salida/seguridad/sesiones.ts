import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { SeguridadSesiones } from '../../../aplicacion/puertos/sesiones.js';

const credenciales = z.object({ sub: z.uuid(), jti: z.uuid() });

export function crearSeguridadSesiones(secretoJwt: string, secretoCsrf: string): SeguridadSesiones {
  const hashFicticio = bcrypt.hash(randomBytes(24).toString('hex'), 12);
  return {
    async verificarClave(clave, hash) { return bcrypt.compare(clave, hash ?? await hashFicticio); },
    firmar: (usuarioId, sesionId, segundos) => jwt.sign({}, secretoJwt, {
      algorithm: 'HS256', expiresIn: segundos, issuer: 'meaugo', subject: usuarioId, jwtid: sesionId,
    }),
    verificar(token) {
      try {
        const datos = credenciales.safeParse(jwt.verify(token, secretoJwt, { algorithms: ['HS256'], issuer: 'meaugo' }));
        return datos.success ? { usuarioId: datos.data.sub, sesionId: datos.data.jti } : null;
      } catch {
        return null;
      }
    },
    csrf: id => createHmac('sha256', secretoCsrf).update(id).digest('base64url'),
  };
}

export function compararSecreto(actual: string | undefined, esperado: string) {
  if (!actual) return false;
  const bytes = Buffer.from(actual);
  const referencia = Buffer.from(esperado);
  return bytes.length === referencia.length && timingSafeEqual(bytes, referencia);
}
