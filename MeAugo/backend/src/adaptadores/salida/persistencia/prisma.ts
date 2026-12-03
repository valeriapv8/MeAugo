import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../../../generado/prisma/client.js';
import { noEncontrado } from '../../../dominio/errores.js';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
export const db = new PrismaClient({ adapter });
export type Transaccion = Prisma.TransactionClient;
export const usuarioVisible = {
  id: true, nombre: true, email: true, rol: true, activo: true, registrado: true, actualizado: true,
} satisfies Prisma.UsuarioSelect;
export const localidadCompleta = { municipio: { include: { departamento: true } } } satisfies Prisma.ComunidadInclude;
export const multimediaVisible = { id: true, mime: true, tamanio: true } satisfies Prisma.ArchivoSelect;
export const multimedia = { orderBy: { orden: 'asc' }, select: { archivo: { select: multimediaVisible } } } as const;
export const ordenAnalisis = [{ fechaMuestreo: 'desc' }, { publicadoEn: 'desc' }, { id: 'desc' }] satisfies Prisma.AnalisisMuestreoOrderByWithRelationInput[];

export const medicionesPublicas = {
  id: true, cuerpoId: true, fechaMuestreo: true, observaciones: true, publicadoEn: true,
  turbidez: { select: { ntu: true, clasificacion: true } },
  caudal: { select: { ancho: true, profundidad: true, velocidad: true, area: true, caudal: true } },
  complementarios: { select: { ph: true, oxigenoDisuelto: true, temperatura: true } },
  archivos: multimedia,
} satisfies Prisma.AnalisisMuestreoSelect;

export const cuerpoVisible = {
  id: true, nombre: true, tipo: true, descripcion: true, latitud: true, longitud: true,
  estado: true, registrado: true, comunidadId: true,
  comunidad: { include: localidadCompleta },
  archivos: multimedia,
  analisis: { where: { estado: 'PUBLICADO' }, orderBy: ordenAnalisis, take: 1, select: medicionesPublicas },
  analisisDocumentales: {
    orderBy: [{ publicadoEn: 'desc' }, { id: 'asc' }],
    select: { id: true, titulo: true, periodo: true, resumen: true, resultados: true, registros: true },
  },
} satisfies Prisma.CuerpoAguaSelect;

export const salidaVisible = {
  cuerpos: { include: { cuerpo: { select: { id: true, nombre: true, tipo: true, latitud: true, longitud: true } } } },
  tecnicos: { include: { tecnico: { select: { id: true, nombre: true, activo: true } } } },
  administrativo: { select: { id: true, nombre: true } },
  _count: { select: { analisis: true } },
} satisfies Prisma.SalidaCampoInclude;

export const analisisPrivado = {
  tecnico: { select: { id: true, nombre: true } },
  cuerpo: { select: { id: true, nombre: true, tipo: true } },
  publicadoPor: { select: { id: true, nombre: true } },
  turbidez: true, caudal: true, complementarios: true, archivos: multimedia,
} satisfies Prisma.AnalisisMuestreoInclude;

export function paginar({ pagina, limite }: { pagina: number; limite: number }) {
  return { skip: (pagina - 1) * limite, take: limite };
}

export function paginaDe<T>(datos: T[], total: number, filtro: { pagina: number; limite: number }) {
  return { datos, total, pagina: filtro.pagina, limite: filtro.limite };
}

export function registrarAuditoria(tx: Transaccion, actorId: string, accion: string, entidad: string, entidadId: string) {
  return tx.auditoria.create({ data: { actorId, accion, entidad, entidadId } });
}

export async function bloquearSalida(tx: Transaccion, salidaId: string) {
  const filas = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM salidas_campo WHERE id = ${salidaId}::uuid FOR UPDATE`;
  if (filas.length === 0) throw noEncontrado();
}
