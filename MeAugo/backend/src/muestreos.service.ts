import type { Prisma } from './generado/prisma/client.js';
import type { UsuarioSesion } from './auth.js';
import { calcularCaudal, clasificarTurbidez, puedeModificarSalida, puedeRevisarAnalisis, validarFechas } from './domain.js';
import { conflicto, invalido, noEncontrado } from './errors.js';
import { validarAdjuntos, cuerpoPorId } from './catalogos.service.js';
import { analisisPrivado, bloquearSalida, db, medicionesPublicas, ordenAnalisis, paginaDe, paginar, registrarAuditoria, salidaVisible, type Transaccion } from './repositories.js';
import * as s from './schemas.js';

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

async function validarAsignaciones(tx: Transaccion, tecnicos: string[], cuerpos: string[]) {
  const tecnicosValidos = await tx.usuario.count({ where: { id: { in: tecnicos }, activo: true, rol: 'TECNICO' } });
  const cuerposValidos = await tx.cuerpoAgua.count({ where: { id: { in: cuerpos }, estado: 'ACTIVO' } });
  if (tecnicosValidos !== tecnicos.length || cuerposValidos !== cuerpos.length) {
    throw invalido('Selecciona técnicos y cuerpos de agua activos.');
  }
}

async function validarEdicionSalida(tx: Transaccion, id: string) {
  await bloquearSalida(tx, id);
  const cantidad = await tx.analisisMuestreo.count({ where: { salidaId: id } });
  if (!puedeModificarSalida(cantidad)) throw conflicto('La salida tiene muestreos registrados.');
}

export async function guardarSalida(datos: s.Entrada<typeof s.salida>, actorId: string, id?: string) {
  if (!validarFechas(datos.fechaInicio, datos.fechaFinal)) throw invalido('La fecha final debe ser igual o posterior a la fecha inicial.');
  return db.$transaction(async tx => {
    if (id) await validarEdicionSalida(tx, id);
    await validarAsignaciones(tx, datos.tecnicos, datos.cuerpos);
    const data = {
      fechaInicio: new Date(datos.fechaInicio),
      fechaFinal: new Date(datos.fechaFinal),
      descripcion: datos.descripcion,
    };
    const tecnicos = datos.tecnicos.map(tecnicoId => ({ tecnicoId }));
    const cuerpos = datos.cuerpos.map(cuerpoId => ({ cuerpoId }));
    if (id) {
      await tx.salidaTecnico.deleteMany({ where: { salidaId: id } });
      await tx.salidaCuerpoAgua.deleteMany({ where: { salidaId: id } });
    }
    const salida = id
      ? await tx.salidaCampo.update({ where: { id }, data: {
        ...data, tecnicos: { create: tecnicos }, cuerpos: { create: cuerpos },
      }, include: salidaVisible })
      : await tx.salidaCampo.create({ data: {
        ...data, administrativoId: actorId, tecnicos: { create: tecnicos }, cuerpos: { create: cuerpos },
      }, include: salidaVisible });
    await registrarAuditoria(tx, actorId, id ? 'EDITAR' : 'CREAR', 'SALIDA_CAMPO', salida.id);
    return salida;
  });
}

export async function eliminarSalida(id: string, actorId: string) {
  await db.$transaction(async tx => {
    await validarEdicionSalida(tx, id);
    await tx.salidaCampo.delete({ where: { id } });
    await registrarAuditoria(tx, actorId, 'ELIMINAR', 'SALIDA_CAMPO', id);
  });
}

export async function registrarAnalisis(datos: s.Entrada<typeof s.registrarAnalisis>, tecnicoId: string) {
  const { archivos, turbidez, caudal, complementarios, fechaMuestreo, ...muestreo } = datos;
  const medidasCaudal = calcularCaudal(caudal.ancho, caudal.profundidad, caudal.velocidad);
  const clasificacion = clasificarTurbidez(turbidez);
  return db.$transaction(async tx => {
    await bloquearSalida(tx, muestreo.salidaId);
    const asignado = await tx.salidaCampo.findUnique({ where: {
      id: muestreo.salidaId,
      tecnicos: { some: { tecnicoId, tecnico: { activo: true, rol: 'TECNICO' } } },
      cuerpos: { some: { cuerpoId: muestreo.cuerpoId } },
    }, select: { id: true } });
    if (!asignado) throw noEncontrado();
    await validarAdjuntos(tx, archivos, tecnicoId, 'MUESTREO');
    const analisis = await tx.analisisMuestreo.create({ data: {
      ...muestreo, tecnicoId, fechaMuestreo: new Date(fechaMuestreo),
      turbidez: { create: { ntu: turbidez, clasificacion } },
      caudal: { create: medidasCaudal },
      complementarios: complementarios && Object.keys(complementarios).length ? { create: complementarios } : undefined,
      archivos: { create: archivos.map((archivoId, orden) => ({ archivoId, orden })) },
    }, include: analisisPrivado });
    await registrarAuditoria(tx, tecnicoId, 'REGISTRAR', 'ANALISIS_MUESTREO', analisis.id);
    return analisis;
  });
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

export async function revisarAnalisis(id: string, revision: s.Entrada<typeof s.revision>, actorId: string) {
  return db.$transaction(async tx => {
    const anterior = await tx.analisisMuestreo.findUnique({ where: { id }, select: { estado: true } });
    if (!anterior) throw noEncontrado();
    if (!puedeRevisarAnalisis(anterior.estado)) throw conflicto('El análisis ya fue publicado.');
    const data = { estado: revision.estado, comentarioRevision: revision.comentario,
      publicadoEn: revision.estado === 'PUBLICADO' ? new Date() : null,
      publicadoPorId: revision.estado === 'PUBLICADO' ? actorId : null,
    };
    const { count } = await tx.analisisMuestreo.updateMany({ where: { id, estado: anterior.estado }, data });
    if (count !== 1) throw conflicto('El estado cambió durante la revisión. Actualiza y vuelve a intentar.');
    const analisis = await tx.analisisMuestreo.findUniqueOrThrow({ where: { id }, include: analisisPrivado });
    await registrarAuditoria(tx, actorId, revision.estado === 'PUBLICADO' ? 'PUBLICAR' : 'OBSERVAR', 'ANALISIS_MUESTREO', id);
    return analisis;
  });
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
