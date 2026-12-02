import { Router, type Request, type RequestHandler, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { cerrarSesion, iniciarSesion, mostrarSesion, proteger, sesionActual } from './auth.js';
import * as catalogo from './catalogos.service.js';
import * as muestreo from './muestreos.service.js';
import * as publicaciones from './publicaciones.service.js';
import * as s from './schemas.js';
import { ErrorApi } from './errors.js';
import { db } from './repositories.js';
import { type RutaApi } from './openapi.js';

export const api = Router();
export const rutas: RutaApi[] = [];
const admin = proteger('ADMINISTRATIVO');
const tecnico = proteger('TECNICO');
const privado = proteger('ADMINISTRATIVO', 'TECNICO');
const actor = (res: Response) => sesionActual(res).usuario;
const identificador = (req: Request) => s.id.parse(req.params.id);

function ruta(config: Omit<RutaApi, 'privada'>, ejecutar: (req: Request, res: Response) => unknown, protegerRuta?: RequestHandler) {
  rutas.push({ ...config, privada: !!protegerRuta });
  const handler: RequestHandler = async (req, res) => {
    const datos = await ejecutar(req, res);
    if (config.estado === 204) { res.status(204).end(); return; }
    res.status(config.estado ?? 200).json(datos);
  };
  api[config.metodo](config.ruta, ...(protegerRuta ? [protegerRuta, handler] : [handler]));
}

const limiteLogin = rateLimit({
  windowMs: 15 * 60_000, limit: 15, standardHeaders: 'draft-8', legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: { codigo: 'LIMITE_EXCEDIDO', mensaje: 'Demasiados intentos. Intenta más tarde.' } },
});
api.post('/autenticacion/login', limiteLogin, iniciarSesion);
api.get('/autenticacion/sesion', privado, mostrarSesion);
api.post('/autenticacion/logout', privado, cerrarSesion);
rutas.push(
  { metodo: 'post', ruta: '/autenticacion/login', grupo: 'Autenticación', resumen: 'Iniciar sesión', entrada: s.login },
  { metodo: 'get', ruta: '/autenticacion/sesion', grupo: 'Autenticación', resumen: 'Consultar la sesión y el token CSRF', privada: true },
  { metodo: 'post', ruta: '/autenticacion/logout', grupo: 'Autenticación', resumen: 'Cerrar la sesión actual', privada: true, estado: 204 },
);

ruta({ metodo: 'get', ruta: '/salud', grupo: 'Salud', resumen: 'Comprobar API y PostgreSQL' }, async () => {
  try { await db.$queryRaw`SELECT 1`; }
  catch { throw new ErrorApi(503, 'NO_DISPONIBLE', 'La base de datos no está disponible.'); }
  return { estado: 'ok', postgres: 'ok' };
});
ruta({ metodo: 'get', ruta: '/usuarios', grupo: 'Usuarios', resumen: 'Listar usuarios', consulta: s.filtroUsuarios },
  req => catalogo.listarUsuarios(s.filtroUsuarios.parse(req.query)), admin);
ruta({ metodo: 'get', ruta: '/usuarios/:id', grupo: 'Usuarios', resumen: 'Consultar usuario' },
  req => catalogo.usuarioPorId(identificador(req)), admin);
ruta({ metodo: 'post', ruta: '/usuarios', grupo: 'Usuarios', resumen: 'Crear usuario', entrada: s.crearUsuario, estado: 201 },
  (req, res) => catalogo.crearUsuario(s.crearUsuario.parse(req.body), actor(res).id), admin);
ruta({ metodo: 'patch', ruta: '/usuarios/:id', grupo: 'Usuarios', resumen: 'Editar o dar de baja usuario', entrada: s.editarUsuario },
  (req, res) => catalogo.editarUsuario(identificador(req), s.editarUsuario.parse(req.body), actor(res).id), admin);

for (const [tipo, esquema] of [
  ['departamentos', s.departamento], ['municipios', s.municipio], ['comunidades', s.comunidad],
] as const) {
  ruta({ metodo: 'get', ruta: '/' + tipo, grupo: 'Localidades', resumen: 'Listar ' + tipo, consulta: s.filtroLocalidades },
    req => catalogo.listarLocalidades(tipo, s.filtroLocalidades.parse(req.query)), admin);
  ruta({ metodo: 'post', ruta: '/' + tipo, grupo: 'Localidades', resumen: 'Registrar localidad', entrada: esquema, estado: 201 },
    (req, res) => catalogo.guardarLocalidad(tipo, req.body, actor(res).id), admin);
  ruta({ metodo: 'patch', ruta: '/' + tipo + '/:id', grupo: 'Localidades', resumen: 'Editar localidad', entrada: esquema },
    (req, res) => catalogo.guardarLocalidad(tipo, req.body, actor(res).id, identificador(req)), admin);
  ruta({ metodo: 'get', ruta: '/publico/' + tipo, grupo: 'Portal público', resumen: 'Consultar ' + tipo, consulta: s.filtroLocalidades },
    req => catalogo.listarLocalidades(tipo, s.filtroLocalidades.parse(req.query)));
}

ruta({ metodo: 'get', ruta: '/cuerpos-agua', grupo: 'Cuerpos de agua', resumen: 'Listar cuerpos de agua', consulta: s.filtroCuerpos },
  req => catalogo.listarCuerpos(s.filtroCuerpos.parse(req.query), false), admin);
ruta({ metodo: 'get', ruta: '/cuerpos-agua/:id', grupo: 'Cuerpos de agua', resumen: 'Consultar cuerpo de agua' },
  req => catalogo.cuerpoPorId(identificador(req), false), admin);
ruta({ metodo: 'post', ruta: '/cuerpos-agua', grupo: 'Cuerpos de agua', resumen: 'Registrar cuerpo de agua', entrada: s.crearCuerpo, estado: 201 },
  (req, res) => catalogo.crearCuerpo(s.crearCuerpo.parse(req.body), actor(res).id), admin);
ruta({ metodo: 'patch', ruta: '/cuerpos-agua/:id', grupo: 'Cuerpos de agua', resumen: 'Editar cuerpo de agua', entrada: s.editarCuerpo },
  (req, res) => catalogo.editarCuerpo(identificador(req), s.editarCuerpo.parse(req.body), actor(res).id), admin);

ruta({ metodo: 'get', ruta: '/salidas', grupo: 'Salidas de campo', resumen: 'Listar las salidas del rol actual', consulta: s.filtroSalidas },
  (req, res) => muestreo.listarSalidas(s.filtroSalidas.parse(req.query), actor(res)), privado);
ruta({ metodo: 'get', ruta: '/salidas/:id', grupo: 'Salidas de campo', resumen: 'Consultar salida de campo' },
  (req, res) => muestreo.salidaPorId(identificador(req), actor(res)), privado);
ruta({ metodo: 'post', ruta: '/salidas', grupo: 'Salidas de campo', resumen: 'Programar salida y asignar recursos', entrada: s.salida, estado: 201 },
  (req, res) => muestreo.guardarSalida(s.salida.parse(req.body), actor(res).id), admin);
ruta({ metodo: 'patch', ruta: '/salidas/:id', grupo: 'Salidas de campo', resumen: 'Editar salida sin muestreos', entrada: s.salida },
  (req, res) => muestreo.guardarSalida(s.salida.parse(req.body), actor(res).id, identificador(req)), admin);
ruta({ metodo: 'delete', ruta: '/salidas/:id', grupo: 'Salidas de campo', resumen: 'Eliminar salida sin muestreos', estado: 204 },
  (req, res) => muestreo.eliminarSalida(identificador(req), actor(res).id), admin);

ruta({ metodo: 'get', ruta: '/analisis', grupo: 'Análisis', resumen: 'Listar los análisis del rol actual', consulta: s.filtroAnalisis },
  (req, res) => muestreo.listarAnalisis(s.filtroAnalisis.parse(req.query), actor(res)), privado);
ruta({ metodo: 'get', ruta: '/analisis/:id', grupo: 'Análisis', resumen: 'Consultar análisis' },
  (req, res) => muestreo.analisisPorId(identificador(req), actor(res)), privado);
ruta({ metodo: 'post', ruta: '/analisis', grupo: 'Análisis', resumen: 'Registrar análisis de muestreo', entrada: s.registrarAnalisis, estado: 201 },
  (req, res) => muestreo.registrarAnalisis(s.registrarAnalisis.parse(req.body), actor(res).id), tecnico);
ruta({ metodo: 'patch', ruta: '/analisis/:id/revision', grupo: 'Publicaciones', resumen: 'Observar o publicar análisis', entrada: s.revision },
  (req, res) => muestreo.revisarAnalisis(identificador(req), s.revision.parse(req.body), actor(res).id), admin);

ruta({ metodo: 'get', ruta: '/articulos', grupo: 'Artículos', resumen: 'Listar artículos y borradores', consulta: s.filtroArticulos },
  req => publicaciones.listarArticulos(s.filtroArticulos.parse(req.query), false), admin);
ruta({ metodo: 'get', ruta: '/articulos/:id', grupo: 'Artículos', resumen: 'Consultar artículo' },
  req => publicaciones.articuloPorId(identificador(req), false), admin);
ruta({ metodo: 'post', ruta: '/articulos', grupo: 'Artículos', resumen: 'Crear artículo', entrada: s.articulo, estado: 201 },
  (req, res) => publicaciones.guardarArticulo(s.articulo.parse(req.body), actor(res).id), admin);
ruta({ metodo: 'patch', ruta: '/articulos/:id', grupo: 'Artículos', resumen: 'Editar o publicar artículo', entrada: s.articulo },
  (req, res) => publicaciones.guardarArticulo(s.articulo.parse(req.body), actor(res).id, identificador(req)), admin);
ruta({ metodo: 'delete', ruta: '/articulos/:id', grupo: 'Artículos', resumen: 'Eliminar artículo', estado: 204 },
  (req, res) => publicaciones.eliminarArticulo(identificador(req), actor(res).id), admin);
ruta({ metodo: 'get', ruta: '/indicadores', grupo: 'Reportes', resumen: 'Consultar indicadores del panel' }, publicaciones.indicadores, admin);
ruta({ metodo: 'get', ruta: '/reportes/comunidades', grupo: 'Reportes', resumen: 'Consultar análisis por comunidad', consulta: s.filtroReporte },
  req => publicaciones.reporteComunidades(s.filtroReporte.parse(req.query)), admin);

ruta({ metodo: 'get', ruta: '/publico/resumen', grupo: 'Portal público', resumen: 'Consultar cifras publicadas' }, publicaciones.resumenPublico);
ruta({ metodo: 'get', ruta: '/publico/cuerpos-agua', grupo: 'Portal público', resumen: 'Explorar cuerpos de agua activos', consulta: s.filtroCuerpos },
  req => catalogo.listarCuerpos(s.filtroCuerpos.parse(req.query), true));
ruta({ metodo: 'get', ruta: '/publico/cuerpos-agua/:id', grupo: 'Portal público', resumen: 'Consultar detalle público' },
  req => catalogo.cuerpoPorId(identificador(req), true));
ruta({ metodo: 'get', ruta: '/publico/cuerpos-agua/:id/analisis', grupo: 'Portal público', resumen: 'Consultar muestreos publicados', consulta: s.filtroAnalisis.pick({ pagina: true, limite: true }) },
  req => muestreo.historialPublico(identificador(req), s.filtroAnalisis.pick({ pagina: true, limite: true }).parse(req.query)));
ruta({ metodo: 'get', ruta: '/publico/articulos', grupo: 'Portal público', resumen: 'Listar artículos publicados', consulta: s.filtroArticulos },
  req => publicaciones.listarArticulos(s.filtroArticulos.parse(req.query), true));
ruta({ metodo: 'get', ruta: '/publico/articulos/:id', grupo: 'Portal público', resumen: 'Consultar artículo publicado' },
  req => publicaciones.articuloPorId(identificador(req), true));
