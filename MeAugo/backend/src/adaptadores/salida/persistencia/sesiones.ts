import type { RepositorioSesiones } from '../../../aplicacion/puertos/sesiones.js';
import { db } from './prisma.js';

const perfil = { id: true, nombre: true, email: true, rol: true, activo: true } as const;

export const sesionesPrisma: RepositorioSesiones = {
  buscarUsuario: email => db.usuario.findUnique({ where: { email }, select: { ...perfil, claveHash: true } }),
  crear: (usuarioId, ahora, expira) => db.$transaction(async tx => {
    await tx.sesion.deleteMany({ where: { usuarioId, expira: { lte: ahora } } });
    return tx.sesion.create({ data: { usuarioId, expira } });
  }),
  buscar: id => db.sesion.findUnique({ where: { id }, include: { usuario: { select: perfil } } }),
  async eliminar(id) { await db.sesion.deleteMany({ where: { id } }); },
};
