import bcrypt from 'bcrypt';
import type { Prisma } from '../../../generado/prisma/client.js';
import { conflicto, invalido, noEncontrado, prohibido } from '../../../dominio/errores.js';
import { cuerpoVisible, db, localidadCompleta, paginaDe, paginar, registrarAuditoria, usuarioVisible, type Transaccion } from './prisma.js';
import * as s from '../../entrada/http/validaciones.js';

export async function listarUsuarios(filtro: s.Entrada<typeof s.filtroUsuarios>) {
  const where: Prisma.UsuarioWhereInput = {
    rol: filtro.rol,
    activo: filtro.activo === undefined ? undefined : filtro.activo === 'true',
    OR: filtro.buscar ? [
      { nombre: { contains: filtro.buscar, mode: 'insensitive' } },
      { email: { contains: filtro.buscar, mode: 'insensitive' } },
    ] : undefined,
  };
  const [datos, total] = await db.$transaction([
    db.usuario.findMany({ where, ...paginar(filtro), orderBy: [{ nombre: 'asc' }, { id: 'asc' }], select: usuarioVisible }),
    db.usuario.count({ where }),
  ], { isolationLevel: 'RepeatableRead' });
  return paginaDe(datos, total, filtro);
}

export async function usuarioPorId(id: string) {
  const usuario = await db.usuario.findUnique({ where: { id }, select: usuarioVisible });
  if (!usuario) throw noEncontrado();
  return usuario;
}

export async function crearUsuario(datos: s.Entrada<typeof s.crearUsuario>, actorId: string) {
  const { clave, ...perfil } = datos;
  const claveHash = await bcrypt.hash(clave, 12);
  return db.$transaction(async tx => {
    const usuario = await tx.usuario.create({ data: { ...perfil, claveHash }, select: usuarioVisible });
    await registrarAuditoria(tx, actorId, 'CREAR', 'USUARIO', usuario.id);
    return usuario;
  });
}

export async function editarUsuario(id: string, datos: s.Entrada<typeof s.editarUsuario>, actorId: string) {
  const { clave, ...perfil } = datos;
  const claveHash = clave === undefined ? undefined : await bcrypt.hash(clave, 12);
  return db.$transaction(async tx => {
    const anterior = await tx.usuario.findUnique({ where: { id }, select: { activo: true, rol: true } });
    if (!anterior) throw noEncontrado();
    if (anterior.activo && anterior.rol === 'ADMINISTRATIVO' && (perfil.activo === false || perfil.rol === 'TECNICO')) {
      const restantes = await tx.usuario.count({ where: { id: { not: id }, activo: true, rol: 'ADMINISTRATIVO' } });
      if (!restantes) throw conflicto('Debe quedar al menos un administrativo activo.');
    }
    if (perfil.rol && perfil.rol !== anterior.rol) {
      const asignaciones = await tx.salidaTecnico.count({ where: { tecnicoId: id } });
      if (asignaciones) throw conflicto('El usuario conserva asignaciones históricas como técnico.');
    }
    const usuario = await tx.usuario.update({ where: { id }, data: { ...perfil, claveHash }, select: usuarioVisible });
    if (claveHash || perfil.rol || perfil.activo === false) await tx.sesion.deleteMany({ where: { usuarioId: id } });
    await registrarAuditoria(tx, actorId, perfil.activo === false ? 'BAJA' : 'EDITAR', 'USUARIO', id);
    return usuario;
  }, { isolationLevel: 'Serializable' });
}

export type TipoLocalidad = 'departamentos' | 'municipios' | 'comunidades';

export async function listarLocalidades(tipo: TipoLocalidad, filtro: s.Entrada<typeof s.filtroLocalidades>) {
  const nombre = filtro.buscar ? { contains: filtro.buscar, mode: 'insensitive' as const } : undefined;
  const opciones = { ...paginar(filtro), orderBy: [{ nombre: 'asc' as const }, { id: 'asc' as const }] };
  if (tipo === 'departamentos') {
    const where = { nombre };
    const [datos, total] = await db.$transaction([db.departamento.findMany({ where, ...opciones }), db.departamento.count({ where })], { isolationLevel: 'RepeatableRead' });
    return paginaDe(datos, total, filtro);
  }
  if (tipo === 'municipios') {
    const where = { nombre, departamentoId: filtro.departamentoId };
    const [datos, total] = await db.$transaction([
      db.municipio.findMany({ where, ...opciones, include: { departamento: true } }), db.municipio.count({ where }),
    ], { isolationLevel: 'RepeatableRead' });
    return paginaDe(datos, total, filtro);
  }
  const where = { nombre, municipioId: filtro.municipioId, municipio: { departamentoId: filtro.departamentoId } };
  const [datos, total] = await db.$transaction([
    db.comunidad.findMany({ where, ...opciones, include: localidadCompleta }), db.comunidad.count({ where }),
  ], { isolationLevel: 'RepeatableRead' });
  return paginaDe(datos, total, filtro);
}

export async function guardarLocalidad(tipo: TipoLocalidad, entrada: unknown, actorId: string, id?: string) {
  return db.$transaction(async tx => {
    const entidad = await persistirLocalidad(tx, tipo, entrada, id);
    await registrarAuditoria(tx, actorId, id ? 'EDITAR' : 'CREAR', tipo.toUpperCase(), entidad.id);
    return entidad;
  });
}

function persistirLocalidad(tx: Transaccion, tipo: TipoLocalidad, entrada: unknown, id?: string) {
  if (tipo === 'departamentos') {
    const data = s.departamento.parse(entrada);
    return id ? tx.departamento.update({ where: { id }, data }) : tx.departamento.create({ data });
  }
  if (tipo === 'municipios') {
    const data = s.municipio.parse(entrada);
    return id ? tx.municipio.update({ where: { id }, data }) : tx.municipio.create({ data });
  }
  const data = s.comunidad.parse(entrada);
  return id ? tx.comunidad.update({ where: { id }, data }) : tx.comunidad.create({ data });
}

export function condicionComunidad(filtro: { municipioId?: string; departamentoId?: string }): Prisma.ComunidadWhereInput {
  return { municipioId: filtro.municipioId, municipio: { departamentoId: filtro.departamentoId } };
}

export async function listarCuerpos(filtro: s.Entrada<typeof s.filtroCuerpos>, publico: boolean) {
  const where: Prisma.CuerpoAguaWhereInput = {
    estado: publico ? 'ACTIVO' : filtro.estado, tipo: filtro.tipo, comunidadId: filtro.comunidadId,
    nombre: filtro.buscar ? { contains: filtro.buscar, mode: 'insensitive' } : undefined,
    comunidad: condicionComunidad(filtro),
  };
  const [datos, total] = await db.$transaction([
    db.cuerpoAgua.findMany({ where, ...paginar(filtro), orderBy: [{ nombre: 'asc' }, { id: 'asc' }], select: cuerpoVisible }),
    db.cuerpoAgua.count({ where }),
  ], { isolationLevel: 'RepeatableRead' });
  return paginaDe(datos, total, filtro);
}

export async function cuerpoPorId(id: string, publico: boolean) {
  const cuerpo = await db.cuerpoAgua.findUnique({ where: { id, estado: publico ? 'ACTIVO' : undefined }, select: cuerpoVisible });
  if (!cuerpo) throw noEncontrado();
  return cuerpo;
}

export async function validarAdjuntos(tx: Transaccion, archivos: string[], usuarioId: string, destino: 'GALERIA' | 'MUESTREO', cuerpoId?: string) {
  if (archivos.length === 0) return;
  const propios = await tx.archivo.count({
    where: {
      id: { in: archivos }, destino, analisis: { is: null },
      OR: [
        { usuarioId, cuerpo: { is: null } },
        ...(cuerpoId ? [{ cuerpo: { is: { cuerpoId } } }] : []),
      ],
    },
  });
  if (propios !== archivos.length) throw prohibido();
}

export async function crearCuerpo(datos: s.Entrada<typeof s.crearCuerpo>, actorId: string) {
  const { archivos, ...cuerpo } = datos;
  return db.$transaction(async tx => {
    await validarAdjuntos(tx, archivos, actorId, 'GALERIA');
    const nuevo = await tx.cuerpoAgua.create({ data: {
      ...cuerpo, archivos: { create: archivos.map((archivoId, orden) => ({ archivoId, orden })) },
    }, select: cuerpoVisible });
    await registrarAuditoria(tx, actorId, 'CREAR', 'CUERPO_AGUA', nuevo.id);
    return nuevo;
  });
}

export async function editarCuerpo(id: string, datos: s.Entrada<typeof s.editarCuerpo>, actorId: string) {
  const { archivos, ...cuerpo } = datos;
  if (archivos === undefined && Object.keys(cuerpo).length === 0) throw invalido('Envía al menos un campo.');
  return db.$transaction(async tx => {
    const filas = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM cuerpos_agua WHERE id = ${id}::uuid FOR UPDATE`;
    if (!filas.length) throw noEncontrado();
    if (archivos !== undefined) {
      await validarAdjuntos(tx, archivos, actorId, 'GALERIA', id);
      await tx.cuerpoAguaArchivo.deleteMany({ where: { cuerpoId: id } });
      await tx.cuerpoAguaArchivo.createMany({ data: archivos.map((archivoId, orden) => ({ cuerpoId: id, archivoId, orden })) });
    }
    const actualizado = await tx.cuerpoAgua.update({ where: { id }, data: cuerpo, select: cuerpoVisible });
    await registrarAuditoria(tx, actorId, 'EDITAR', 'CUERPO_AGUA', id);
    return actualizado;
  });
}
