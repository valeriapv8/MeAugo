import { z } from 'zod';
import { roles } from '../../../dominio/reglas.js';

export const id = z.uuid();
export const rol = z.enum(roles);
export const tipoAgua = z.enum(['RIO', 'ARROYO', 'LAGO', 'HUMEDAL']);
export const estadoCuerpo = z.enum(['ACTIVO', 'INACTIVO']);
export const estadoAnalisis = z.enum(['PENDIENTE', 'OBSERVADO', 'PUBLICADO']);
export const destino = z.enum(['GALERIA', 'MUESTREO']);
export const mimes = z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']);
export const nombre = z.string().trim().min(2).max(120);
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const clave = z.string().min(12).refine(valor => Buffer.byteLength(valor, 'utf8') <= 72, 'La contraseña admite hasta 72 bytes.');
const descripcion = z.string().trim().min(1).max(4000);
const fecha = z.iso.date();
const ids = (maximo: number) => z.array(id).max(maximo)
  .refine(valores => new Set(valores).size === valores.length, 'Hay identificadores duplicados.');
export const pagina = {
  pagina: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100000)).default(1),
  limite: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).default(12),
};
export const buscar = z.string().trim().max(120).optional();
export const filtroUsuarios = z.strictObject({ ...pagina, buscar, rol: rol.optional(), activo: z.enum(['true', 'false']).optional() });
export const crearUsuario = z.strictObject({ nombre, email, clave, rol });
export const editarUsuario = crearUsuario.partial().extend({ activo: z.boolean().optional() })
  .refine(datos => Object.keys(datos).length > 0, 'Envía al menos un campo.');
export const login = z.strictObject({ email, clave: z.string().min(1).max(72).refine(valor => Buffer.byteLength(valor) <= 72) });
export const departamento = z.strictObject({ nombre });
export const municipio = z.strictObject({ nombre, departamentoId: id });
export const comunidad = z.strictObject({ nombre, municipioId: id });
export const filtroLocalidades = z.strictObject({ ...pagina, buscar, departamentoId: id.optional(), municipioId: id.optional() });
export const crearCuerpo = z.strictObject({
  nombre, tipo: tipoAgua, descripcion, comunidadId: id,
  latitud: z.number().min(-90).max(90), longitud: z.number().min(-180).max(180),
  estado: estadoCuerpo.default('ACTIVO'), archivos: ids(24).default([]),
});
export const editarCuerpo = crearCuerpo.extend({ estado: estadoCuerpo, archivos: ids(24) }).partial();
export const filtroCuerpos = z.strictObject({
  ...pagina, buscar, tipo: tipoAgua.optional(), estado: estadoCuerpo.optional(),
  departamentoId: id.optional(), municipioId: id.optional(), comunidadId: id.optional(),
});
export const salida = z.strictObject({
  fechaInicio: fecha, fechaFinal: fecha, descripcion,
  tecnicos: ids(100).refine(lista => lista.length > 0, 'Selecciona al menos un técnico.'),
  cuerpos: ids(100).refine(lista => lista.length > 0, 'Selecciona al menos un cuerpo de agua.'),
});
export const filtroSalidas = z.strictObject({
  ...pagina, departamentoId: id.optional(), cuerpoId: id.optional(), tecnicoId: id.optional(),
});
export const registrarAnalisis = z.strictObject({
  salidaId: id, cuerpoId: id, fechaMuestreo: fecha,
  observaciones: z.string().trim().max(4000).default(''),
  turbidez: z.number().nonnegative(),
  caudal: z.strictObject({ ancho: z.number().positive(), profundidad: z.number().positive(), velocidad: z.number().nonnegative() }),
  complementarios: z.strictObject({
    ph: z.number().min(0).max(14).optional(), oxigenoDisuelto: z.number().nonnegative().optional(),
    temperatura: z.number().optional(),
  }).optional(),
  archivos: ids(24).default([]),
});
export const revision = z.discriminatedUnion('estado', [
  z.strictObject({ estado: z.literal('OBSERVADO'), comentario: descripcion }),
  z.strictObject({ estado: z.literal('PUBLICADO'), comentario: descripcion.optional() }),
]);
export const filtroAnalisis = z.strictObject({ ...pagina, estado: estadoAnalisis.optional(), cuerpoId: id.optional(), salidaId: id.optional() });
export const articulo = z.strictObject({
  titulo: z.string().trim().min(3).max(160),
  resumen: z.string().trim().min(1).max(400),
  contenido: z.string().trim().min(1).max(30000),
  cuerpoId: id.nullable().default(null),
  publicar: z.boolean().default(false),
});
export const filtroArticulos = z.strictObject({ ...pagina, buscar, cuerpoId: id.optional() });
export const filtroReporte = z.strictObject({ ...pagina, departamentoId: id.optional(), municipioId: id.optional(), comunidadId: id.optional() });
export type Entrada<T extends z.ZodType> = z.output<T>;
