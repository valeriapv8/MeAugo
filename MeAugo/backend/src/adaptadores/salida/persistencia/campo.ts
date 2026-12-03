import type { Prisma } from '../../../generado/prisma/client.js';
import type { UsuarioSesion } from '../../../dominio/reglas.js';
import type { OperacionesCampo, RepositorioCampo } from '../../../aplicacion/puertos/campo.js';
import { noEncontrado } from '../../../dominio/errores.js';
import { validarAdjuntos, cuerpoPorId } from './catalogos.js';
import { analisisPrivado, bloquearSalida, db, medicionesPublicas, ordenAnalisis, paginaDe, paginar, registrarAuditoria, salidaVisible, type Transaccion } from './prisma.js';
import type * as s from '../../entrada/http/validaciones.js';

export async function listarSalidas(filtro: s.Entrada<typeof s.filtroSalidas>, usuario: UsuarioSesion) {
  const tecnicoId = usuario.rol === 'TECNICO' ? usuario.id : filtro.tecnicoId;
  const where: Prisma.SalidaCampoWhereInput = {
    tecnicos: tecnicoId ? { some: { tecnicoId } } : undefined,
    cuerpos: filtro.cuerpoId || filtro.departamentoId ? { some: {
      cuerpoId: filtro.cuerpoId,
      cuerpo: { comunidad: { municipio: { departamentoId: filtro.departamentoId } } },
    } } : undefined,
  };
  const [datos, total] = await db.$transaction([
    db.salidaCampo.findMany({ where, ...paginar(filtro), orderBy: [{ fechaInicio: 'desc' }, { id: 'desc' }], include: salidaVisible }),
    db.salidaCampo.count({ where }),
  ], { isolationLevel: 'RepeatableRead' });
  return paginaDe(datos, total, filtro);
}

export async function salidaPorId(id: string, usuario: UsuarioSesion) {
  const salida = await db.salidaCampo.findUnique({
    where: { id, tecnicos: usuario.rol === 'TECNICO' ? { some: { tecnicoId: usuario.id } } : undefined },
    include: salidaVisible,
  });
  if (!salida) throw noEncontrado();
  return salida;
}

export async function listarAnalisis(filtro: s.Entrada<typeof s.filtroAnalisis>, usuario: UsuarioSesion) {
  const where = { cuerpoId: filtro.cuerpoId, estado: filtro.estado, salidaId: filtro.salidaId, tecnicoId: usuario.rol === 'TECNICO' ? usuario.id : undefined };
  const [datos, total] = await db.$transaction([
    db.analisisMuestreo.findMany({ where, ...paginar(filtro), orderBy: ordenAnalisis, include: analisisPrivado }),
    db.analisisMuestreo.count({ where }),
  ], { isolationLevel: 'RepeatableRead' });
  return paginaDe(datos, total, filtro);
}

export async function analisisPorId(id: string, usuario: UsuarioSesion) {
  const analisis = await db.analisisMuestreo.findUnique({
    where: { id, tecnicoId: usuario.rol === 'TECNICO' ? usuario.id : undefined },
    include: analisisPrivado,
  });
  if (!analisis) throw noEncontrado();
  return analisis;
}

export async function historialPublico(cuerpoId: string, filtro: s.Entrada<typeof s.filtroAnalisis>) {
  await cuerpoPorId(cuerpoId, true);
  const where = { cuerpoId, estado: 'PUBLICADO' as const, cuerpo: { estado: 'ACTIVO' as const } };
  const [datos, total] = await db.$transaction([
    db.analisisMuestreo.findMany({ where, ...paginar(filtro), orderBy: ordenAnalisis, select: medicionesPublicas }),
    db.analisisMuestreo.count({ where }),
  ], { isolationLevel: 'RepeatableRead' });
  return paginaDe(datos, total, filtro);
}

type Salida = Prisma.SalidaCampoGetPayload<{ include: typeof salidaVisible }>;
type Analisis = Prisma.AnalisisMuestreoGetPayload<{ include: typeof analisisPrivado }>;

function operaciones(tx: Transaccion): OperacionesCampo<Salida, Analisis> {
  return {
    async contarMuestreosConBloqueo(id) {
      await bloquearSalida(tx, id);
      return tx.analisisMuestreo.count({ where: { salidaId: id } });
    },
    async asignacionesValidas(tecnicos, cuerpos) {
      const habilitados = await tx.usuario.count({ where: { id: { in: tecnicos }, activo: true, rol: 'TECNICO' } });
      const activos = await tx.cuerpoAgua.count({ where: { id: { in: cuerpos }, estado: 'ACTIVO' } });
      return habilitados === tecnicos.length && activos === cuerpos.length;
    },
    async guardarSalida(datos, actorId, id) {
      const data = {
        fechaInicio: new Date(datos.fechaInicio),
        fechaFinal: new Date(datos.fechaFinal),
        descripcion: datos.descripcion,
        tecnicos: { create: datos.tecnicos.map(tecnicoId => ({ tecnicoId })) },
        cuerpos: { create: datos.cuerpos.map(cuerpoId => ({ cuerpoId })) },
      };
      if (id) {
        await tx.salidaTecnico.deleteMany({ where: { salidaId: id } });
        await tx.salidaCuerpoAgua.deleteMany({ where: { salidaId: id } });
      }
      const salida = id
        ? await tx.salidaCampo.update({ where: { id }, data, include: salidaVisible })
        : await tx.salidaCampo.create({ data: { ...data, administrativoId: actorId }, include: salidaVisible });
      await registrarAuditoria(tx, actorId, id ? 'EDITAR' : 'CREAR', 'SALIDA_CAMPO', salida.id);
      return salida;
    },
    async eliminarSalida(id, actorId) {
      await tx.salidaCampo.delete({ where: { id } });
      await registrarAuditoria(tx, actorId, 'ELIMINAR', 'SALIDA_CAMPO', id);
    },
    async tecnicoAsignado(salidaId, cuerpoId, tecnicoId) {
      await bloquearSalida(tx, salidaId);
      return Boolean(await tx.salidaCampo.findUnique({ where: {
        id: salidaId,
        tecnicos: { some: { tecnicoId, tecnico: { activo: true, rol: 'TECNICO' } } },
        cuerpos: { some: { cuerpoId } },
      }, select: { id: true } }));
    },
    validarEvidencias: (archivos, tecnicoId) => validarAdjuntos(tx, archivos, tecnicoId, 'MUESTREO'),
    async guardarMuestreo(datos, tecnicoId) {
      const { archivos, turbidez, clasificacion, caudal, complementarios, fechaMuestreo, ...muestreo } = datos;
      const analisis = await tx.analisisMuestreo.create({ data: {
        ...muestreo, tecnicoId, fechaMuestreo: new Date(fechaMuestreo),
        turbidez: { create: { ntu: turbidez, clasificacion } },
        caudal: { create: caudal },
        complementarios: complementarios && Object.keys(complementarios).length ? { create: complementarios } : undefined,
        archivos: { create: archivos.map((archivoId, orden) => ({ archivoId, orden })) },
      }, include: analisisPrivado });
      await registrarAuditoria(tx, tecnicoId, 'REGISTRAR', 'ANALISIS_MUESTREO', analisis.id);
      return analisis;
    },
    async estadoMuestreo(id) {
      const anterior = await tx.analisisMuestreo.findUnique({ where: { id }, select: { estado: true } });
      return anterior?.estado ?? null;
    },
    async guardarRevision(id, anterior, revision, actorId) {
      const publica = revision.estado === 'PUBLICADO';
      const { count } = await tx.analisisMuestreo.updateMany({ where: { id, estado: anterior }, data: {
        estado: revision.estado, comentarioRevision: revision.comentario,
        publicadoEn: publica ? new Date() : null, publicadoPorId: publica ? actorId : null,
      } });
      if (count !== 1) return null;
      const analisis = await tx.analisisMuestreo.findUniqueOrThrow({ where: { id }, include: analisisPrivado });
      await registrarAuditoria(tx, actorId, publica ? 'PUBLICAR' : 'OBSERVAR', 'ANALISIS_MUESTREO', id);
      return analisis;
    },
  };
}

export const campoPrisma: RepositorioCampo<Salida, Analisis> = {
  enTransaccion: ejecutar => db.$transaction(tx => ejecutar(operaciones(tx))),
};
