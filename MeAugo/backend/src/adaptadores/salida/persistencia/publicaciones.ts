import { Prisma } from '../../../generado/prisma/client.js';
import { condicionComunidad } from './catalogos.js';
import { noEncontrado } from '../../../dominio/errores.js';
import { db, localidadCompleta, paginaDe, paginar, registrarAuditoria } from './prisma.js';
import * as s from '../../entrada/http/validaciones.js';

const articuloVisible = {
  id: true, titulo: true, resumen: true, contenido: true, publicadoEn: true, registrado: true, cuerpoId: true,
  cuerpo: { select: { nombre: true, id: true } },
} satisfies Prisma.ArticuloSelect;

const soloPublicado: Prisma.ArticuloWhereInput = {
  publicadoEn: { not: null },
  OR: [{ cuerpoId: null }, { cuerpo: { estado: 'ACTIVO' } }],
};

export async function listarArticulos(filtro: s.Entrada<typeof s.filtroArticulos>, publico: boolean) {
  const where = {
    ...(publico ? soloPublicado : {}), cuerpoId: filtro.cuerpoId,
    titulo: filtro.buscar ? { contains: filtro.buscar, mode: 'insensitive' as const } : undefined,
  };
  const [datos, total] = await db.$transaction([
    db.articulo.findMany({ where, ...paginar(filtro), orderBy: [{ publicadoEn: { sort: 'desc', nulls: 'last' } }, { registrado: 'desc' }, { id: 'desc' }], select: articuloVisible }),
    db.articulo.count({ where }),
  ], { isolationLevel: 'RepeatableRead' });
  return paginaDe(datos, total, filtro);
}

export async function articuloPorId(id: string, publico: boolean) {
  const articulo = await db.articulo.findFirst({ where: { id, ...(publico ? soloPublicado : {}) }, select: articuloVisible });
  if (!articulo) throw noEncontrado();
  return articulo;
}

export async function guardarArticulo(datos: s.Entrada<typeof s.articulo>, actorId: string, id?: string) {
  const { publicar, ...campos } = datos;
  return db.$transaction(async tx => {
    const previo = id ? await tx.articulo.findUnique({ where: { id }, select: { publicadoEn: true } }) : null;
    if (id && !previo) throw noEncontrado();
    const data = { ...campos, publicadoEn: publicar ? previo?.publicadoEn ?? new Date() : null };
    const articulo = id
      ? await tx.articulo.update({ where: { id }, data, select: articuloVisible })
      : await tx.articulo.create({ data: { ...data, autorId: actorId }, select: articuloVisible });
    await registrarAuditoria(tx, actorId, id ? 'EDITAR' : 'CREAR', 'ARTICULO', articulo.id);
    return articulo;
  });
}

export async function eliminarArticulo(id: string, actorId: string) {
  await db.$transaction(async tx => {
    await tx.articulo.delete({ where: { id } });
    await registrarAuditoria(tx, actorId, 'ELIMINAR', 'ARTICULO', id);
  });
}

export async function indicadores() {
  const porEstado = db.analisisMuestreo.groupBy({ by: ['estado'], _count: { estado: true } });
  const [cuerpos, salidas, tecnicos, analisis, comunidades, articulos, documentales] = await db.$transaction([
    db.cuerpoAgua.count({ where: { estado: 'ACTIVO' } }),
    db.salidaCampo.count(),
    db.usuario.count({ where: { rol: 'TECNICO', activo: true } }),
    porEstado,
    db.comunidad.count(),
    db.articulo.count({ where: soloPublicado }),
    db.analisisDocumental.count({ where: { cuerpo: { estado: 'ACTIVO' } } }),
  ], { isolationLevel: 'RepeatableRead' });
  return { cuerpos, salidas, tecnicos, comunidades, articulos, documentales,
    analisis: Object.fromEntries(analisis.map(fila => [fila.estado, fila._count.estado])),
  };
}

export async function resumenPublico() {
  const [cuerpos, analisis, comunidades, documentales] = await db.$transaction([
    db.cuerpoAgua.count({ where: { estado: 'ACTIVO' } }),
    db.analisisMuestreo.count({ where: { estado: 'PUBLICADO', cuerpo: { estado: 'ACTIVO' } } }),
    db.comunidad.count({ where: { cuerpos: { some: { estado: 'ACTIVO' } } } }),
    db.analisisDocumental.count({ where: { cuerpo: { estado: 'ACTIVO' } } }),
  ], { isolationLevel: 'RepeatableRead' });
  return { cuerpos, analisis, comunidades, documentales };
}

export async function reporteComunidades(filtro: s.Entrada<typeof s.filtroReporte>) {
  const where = { ...condicionComunidad(filtro), id: filtro.comunidadId };
  return db.$transaction(async tx => {
    const total = await tx.comunidad.count({ where });
    const comunidades = await tx.comunidad.findMany({
      where, ...paginar(filtro), orderBy: [{ nombre: 'asc' }, { id: 'asc' }], include: localidadCompleta,
    });
    if (!comunidades.length) return paginaDe([], total, filtro);
    const ids = comunidades.map(comunidad => comunidad.id);
    const resumen = await tx.$queryRaw<{ id: string; cuerpos: number; totalAnalisis: number; publicados: number; ultimoMuestreo: Date | null }[]>`
      SELECT c.id, COUNT(DISTINCT a.id)::int AS cuerpos, COUNT(m.id)::int AS "totalAnalisis",
        COUNT(m.id) FILTER (WHERE m.estado = 'PUBLICADO')::int AS publicados, MAX(m."fechaMuestreo") AS "ultimoMuestreo"
      FROM comunidades c
      LEFT JOIN cuerpos_agua a ON a."comunidadId" = c.id
      LEFT JOIN analisis_muestreo m ON m."cuerpoId" = a.id
      WHERE c.id IN (${Prisma.join(ids.map(id => Prisma.sql`${id}::uuid`))})
      GROUP BY c.id`;
    const porComunidad = new Map(resumen.map(fila => [fila.id, fila]));
    return paginaDe(comunidades.map(comunidad => ({ ...comunidad, resumen: porComunidad.get(comunidad.id) })), total, filtro);
  }, { isolationLevel: 'RepeatableRead' });
}
