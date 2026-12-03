import type { RepositorioArchivos } from '../../../aplicacion/puertos/archivos.js';
import { db } from './prisma.js';

export const archivosPrisma: RepositorioArchivos = {
  async registrar(datos, usuarioId) {
    await db.archivo.create({ data: { ...datos, usuarioId } });
  },
  async buscar(id) {
    const archivo = await db.archivo.findUnique({ where: { id }, include: {
      cuerpo: { select: { cuerpo: { select: { estado: true } } } },
      analisis: { select: { analisis: { select: { estado: true, tecnicoId: true, cuerpo: { select: { estado: true } } } } } },
    } });
    if (!archivo) return null;
    const muestra = archivo.analisis?.analisis;
    return {
      mime: archivo.mime, tamanio: archivo.tamanio, usuarioId: archivo.usuarioId,
      galeria: archivo.cuerpo ? { activa: archivo.cuerpo.cuerpo.estado === 'ACTIVO' } : null,
      muestreo: muestra ? { estado: muestra.estado, tecnicoId: muestra.tecnicoId, cuerpoActivo: muestra.cuerpo.estado === 'ACTIVO' } : null,
    };
  },
  async eliminarSiHuerfano(id, anteriorA) {
    const { count } = await db.archivo.deleteMany({ where: {
      id, registrado: { lt: anteriorA }, analisis: { is: null }, cuerpo: { is: null },
    } });
    return count > 0 || !await db.archivo.findUnique({ where: { id }, select: { id: true } });
  },
};
