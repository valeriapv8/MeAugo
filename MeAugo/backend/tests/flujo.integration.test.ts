import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import supertest from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApp } from '../src/app.js';
import { componer } from '../src/configuracion/composicion.js';
import { config } from '../src/configuracion/entorno.js';
import { db } from '../src/adaptadores/salida/persistencia/prisma.js';

const origen = 'http://localhost';
const api = '/api/v1';
const dominio = randomUUID().slice(0, 8) + '.test';
const clave = randomBytes(24).toString('hex');
type Agente = ReturnType<typeof supertest.agent>;
type Acceso = { agente: Agente; csrf: string; cookie: string };
const app = crearApp(componer(async () => true));
let adminId: string;
let tecnicoId: string;
let otroId: string;
let depId: string;
let comId: string;
let cuerpoId: string;
let otroCuerpoId: string;
let salidaId: string;
let analisisId: string;
let archivoId: string;
let admin: Acceso;
let tecnico: Acceso;
let otro: Acceso;

async function iniciar(email: string): Promise<Acceso> {
  const agente = supertest.agent(app);
  const respuesta = await agente.post(api + '/autenticacion/login').set('Origin', origen).send({ email, clave }).expect(200);
  expect(respuesta.body.usuario).not.toHaveProperty('claveHash');
  const cookies = respuesta.headers['set-cookie'] as unknown as string[];
  expect(cookies?.[0]).toMatch(/HttpOnly/);
  expect(cookies?.[0]).toMatch(/SameSite=Lax/);
  return { agente, csrf: respuesta.body.csrfToken, cookie: cookies[0].split(';')[0] };
}

function mutar(acceso: Acceso, metodo: 'post' | 'patch' | 'delete', ruta: string) {
  return acceso.agente[metodo](api + ruta).set('Origin', origen).set('X-CSRF-Token', acceso.csrf);
}

const datosSalida = () => ({
  fechaInicio: '2026-03-11', fechaFinal: '2026-03-13', descripcion: 'Control de calidad de agua',
  tecnicos: [tecnicoId], cuerpos: [cuerpoId],
});
const muestra = () => ({
  salidaId, cuerpoId, fechaMuestreo: '2026-03-12', turbidez: 5,
  caudal: { ancho: 5, profundidad: 1.5, velocidad: .8 }, complementarios: { ph: 7.2 }, observaciones: 'Registro de prueba',
});

beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !/^\/[a-z0-9_]+_test$/.test(new URL(url).pathname)
    || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) {
    throw new Error('TEST_DATABASE_URL debe apuntar a una base PostgreSQL local con sufijo _test.');
  }
  const claveHash = await bcrypt.hash(clave, 12);
  const perfiles = await db.usuario.createManyAndReturn({ data: [
    { nombre: 'Administración', email: 'admin@' + dominio, rol: 'ADMINISTRATIVO', claveHash },
    { nombre: 'Técnico uno', email: 'tecnico@' + dominio, rol: 'TECNICO', claveHash },
    { nombre: 'Técnico dos', email: 'otro@' + dominio, rol: 'TECNICO', claveHash },
  ], select: { id: true, email: true } });
  const idDe = (nombre: string) => perfiles.find(p => p.email === nombre + '@' + dominio)!.id;
  adminId = idDe('admin');
  tecnicoId = idDe('tecnico');
  otroId = idDe('otro');
  [admin, tecnico, otro] = await Promise.all(['admin', 'tecnico', 'otro'].map(nombre => iniciar(nombre + '@' + dominio)));
});

afterAll(async () => { await db.$disconnect(); });

describe('MeAugo con PostgreSQL', () => {
  it('autentica, exige sesión, CSRF y rol, y publica OpenAPI', async () => {
    await supertest(app).get(api + '/salud').expect(200, { estado: 'ok', postgres: 'ok' });
    await supertest(app).get(api + '/usuarios').expect(401);
    await tecnico.agente.get(api + '/usuarios').expect(403);
    await admin.agente.post(api + '/departamentos').set('Origin', origen).send({ nombre: 'No válido' }).expect(403);
    await supertest(app).post(api + '/autenticacion/login').set('Origin', origen).send({ email: 'admin@' + dominio, clave: 'incorrecta' }).expect(401);
    const spec = await supertest(app).get(api + '/openapi.json').expect(200);
    expect(spec.body.paths).toHaveProperty(['/api/v1/analisis/{id}/revision']);
    expect(spec.body.paths).toHaveProperty(['/media/{id}']);
  });

  it('crea localidades, evita duplicados y registra cuerpos georreferenciados', async () => {
    const nombre = 'Depto ' + dominio;
    const dep = await mutar(admin, 'post', '/departamentos').send({ nombre }).expect(201);
    depId = dep.body.id;
    await mutar(admin, 'post', '/departamentos').send({ nombre: nombre.toUpperCase() }).expect(409);
    const mun = await mutar(admin, 'post', '/municipios').send({ nombre: 'Municipio de prueba', departamentoId: depId }).expect(201);
    const com = await mutar(admin, 'post', '/comunidades').send({ nombre: 'Comunidad de prueba', municipioId: mun.body.id }).expect(201);
    comId = com.body.id;
    const cuerpo = { nombre: 'Río de prueba', tipo: 'RIO', descripcion: 'Monitoreo de referencia', comunidadId: comId, latitud: -16.5, longitud: -68.1 };
    await mutar(admin, 'post', '/cuerpos-agua').send({ ...cuerpo, latitud: 95 }).expect(400);
    const alta = await mutar(admin, 'post', '/cuerpos-agua').send(cuerpo).expect(201);
    cuerpoId = alta.body.id;
    otroCuerpoId = (await mutar(admin, 'post', '/cuerpos-agua').send({ ...cuerpo, nombre: 'Otro río' }).expect(201)).body.id;
    expect(alta.body.comunidad.municipio.departamento.id).toBe(depId);
    const publico = await supertest(app).get(api + '/publico/cuerpos-agua/' + cuerpoId).expect(200);
    expect(publico.body.analisis).toEqual([]);
  });

  it('programa la salida y restringe asignaciones por técnico y cuerpo', async () => {
    await mutar(admin, 'post', '/salidas').send({ ...datosSalida(), fechaFinal: '2026-03-01' }).expect(400);
    const salida = await mutar(admin, 'post', '/salidas').send(datosSalida()).expect(201);
    salidaId = salida.body.id;
    expect(salida.body.tecnicos[0].tecnico.id).toBe(tecnicoId);
    await tecnico.agente.get(api + '/salidas/' + salidaId).expect(200);
    await otro.agente.get(api + '/salidas/' + salidaId).expect(404);
    const filtro = await otro.agente.get(api + '/salidas').query({ tecnicoId }).expect(200);
    expect(filtro.body.total).toBe(0);
    await mutar(otro, 'post', '/analisis').send(muestra()).expect(404);
    await mutar(tecnico, 'post', '/analisis').send({ ...muestra(), cuerpoId: otroCuerpoId }).expect(404);
    const seleccion = await admin.agente.get(api + '/salidas').query({ departamentoId: depId, cuerpoId, tecnicoId }).expect(200);
    expect(seleccion.body.datos.map((fila: { id: string }) => fila.id)).toContain(salidaId);
  });

  it('registra el análisis y mantiene privadas las mediciones y evidencias', async () => {
    archivoId = randomUUID();
    const rutaInterna = '/internal/archivos';
    await supertest(app).post(rutaInterna + '/registrar').expect(403);
    await supertest(app).post(rutaInterna + '/registrar').set({
      Origin: origen, Cookie: tecnico.cookie, 'x-csrf-token': tecnico.csrf, 'x-meaugo-interno': config.FILES_INTERNAL_SECRET,
    }).send({ id: archivoId, destino: 'MUESTREO', mime: 'image/png', tamanio: 64 }).expect(201);
    const analisis = await mutar(tecnico, 'post', '/analisis').send({ ...muestra(), archivos: [archivoId] }).expect(201);
    analisisId = analisis.body.id;
    expect(analisis.body.caudal).toMatchObject({ area: 7.5, caudal: 6 });
    expect(analisis.body.turbidez.clasificacion).toBe('LIGERAMENTE_TURBIA');
    expect(analisis.body.estado).toBe('PENDIENTE');
    await otro.agente.get(api + '/analisis/' + analisisId).expect(404);
    await mutar(tecnico, 'patch', '/analisis/' + analisisId + '/revision').send({ estado: 'PUBLICADO' }).expect(403);
    await mutar(admin, 'patch', '/salidas/' + salidaId).send(datosSalida()).expect(409);
    await mutar(admin, 'delete', '/salidas/' + salidaId).expect(409);
    const publico = await supertest(app).get(api + '/publico/cuerpos-agua/' + cuerpoId + '/analisis').expect(200);
    expect(publico.body.total).toBe(0);
    await supertest(app).get(rutaInterna + '/' + archivoId).set('x-meaugo-interno', config.FILES_INTERNAL_SECRET).expect(404);
    await supertest(app).get(rutaInterna + '/' + archivoId).set({ 'x-meaugo-interno': config.FILES_INTERNAL_SECRET, Cookie: otro.cookie }).expect(404);
    await supertest(app).get(rutaInterna + '/' + archivoId).set({ 'x-meaugo-interno': config.FILES_INTERNAL_SECRET, Cookie: tecnico.cookie }).expect(200);
  });

  it('observa y publica con trazabilidad sin divulgar identidades internas', async () => {
    const ruta = '/analisis/' + analisisId + '/revision';
    await mutar(admin, 'patch', ruta).send({ estado: 'OBSERVADO', comentario: 'Revisado en laboratorio' }).expect(200);
    const privado = await tecnico.agente.get(api + '/analisis/' + analisisId).expect(200);
    expect(privado.body.comentarioRevision).toBe('Revisado en laboratorio');
    const observado = await supertest(app).get(api + '/publico/cuerpos-agua/' + cuerpoId + '/analisis').expect(200);
    expect(observado.body.total).toBe(0);
    const publicado = await mutar(admin, 'patch', ruta).send({ estado: 'PUBLICADO' }).expect(200);
    expect(publicado.body.publicadoPor.id).toBe(adminId);
    expect(publicado.body.publicadoEn).toBeTruthy();
    await mutar(admin, 'patch', ruta).send({ estado: 'OBSERVADO', comentario: 'Otro estado' }).expect(409);
    const publico = await supertest(app).get(api + '/publico/cuerpos-agua/' + cuerpoId + '/analisis').expect(200);
    expect(publico.body.datos[0]).toMatchObject({ id: analisisId, turbidez: { ntu: 5 } });
    for (const dato of ['tecnico', 'tecnicoId', 'publicadoPorId', 'comentarioRevision']) expect(publico.body.datos[0]).not.toHaveProperty(dato);
    await supertest(app).get('/internal/archivos/' + archivoId).set('x-meaugo-interno', config.FILES_INTERNAL_SECRET).expect(200);
    const reporte = await admin.agente.get(api + '/reportes/comunidades').query({ comunidadId: comId }).expect(200);
    expect(reporte.body.datos[0].resumen).toMatchObject({ cuerpos: 2, totalAnalisis: 1, publicados: 1 });
    await admin.agente.get(api + '/indicadores').expect(200);
  });

  it('expone referencias documentales en la ficha pública de un cuerpo activo', async () => {
    const documento = await db.analisisDocumental.create({ data: {
      cuerpoId, titulo: 'Referencia institucional', periodo: 'Junio de 2024',
      resumen: 'Lectura histórica de la fuente publicada.', resultados: ['Caudal reportado'],
      fuente: 'Organismo de monitoreo', fuenteUrl: 'https://example.org/informe',
      registros: [{ fecha: '2024-06-01', sitio: 'Estación', tipo: 'Campo', detalle: 'Observación histórica.',
        mediciones: [{ parametro: 'Caudal', unidad: 'm³/s', valor: 6 }] }],
    } });
    const ruta = api + '/publico/cuerpos-agua/' + cuerpoId;
    const ficha = await supertest(app).get(ruta).expect(200);
    expect(ficha.body.analisisDocumentales).toEqual([{
      id: documento.id, titulo: documento.titulo, periodo: documento.periodo, resumen: documento.resumen,
      resultados: documento.resultados, registros: documento.registros,
    }]);
    const historia = await supertest(app).get(ruta + '/analisis').expect(200);
    expect(historia.body.datos.map((item: { id: string }) => item.id)).not.toContain(documento.id);
    await mutar(admin, 'patch', '/cuerpos-agua/' + cuerpoId).send({ estado: 'INACTIVO' }).expect(200);
    await supertest(app).get(ruta).expect(404);
    await mutar(admin, 'patch', '/cuerpos-agua/' + cuerpoId).send({ estado: 'ACTIVO' }).expect(200);
  });

  it('serializa el registro de muestreo y la eliminación de la salida', async () => {
    const segunda = await mutar(admin, 'post', '/salidas').send(datosSalida()).expect(201);
    const id = segunda.body.id;
    const [eliminar, registrar] = await Promise.all([
      mutar(admin, 'delete', '/salidas/' + id),
      mutar(tecnico, 'post', '/analisis').send({ ...muestra(), salidaId: id }),
    ]);
    expect([[204, 404], [409, 201]]).toContainEqual([eliminar.status, registrar.status]);
  });

  it('muestra únicamente artículos publicados y revoca sesiones al dar de baja', async () => {
    const articulo = { titulo: 'Monitoreo educativo', resumen: 'Introducción', contenido: 'Resultados publicados a disposición de la comunidad.', cuerpoId };
    const alta = await mutar(admin, 'post', '/articulos').send(articulo).expect(201);
    const ruta = '/articulos/' + alta.body.id;
    await supertest(app).get(api + '/publico' + ruta).expect(404);
    await mutar(admin, 'patch', ruta).send({ ...articulo, publicar: true }).expect(200);
    await supertest(app).get(api + '/publico' + ruta).expect(200);
    await mutar(admin, 'patch', '/usuarios/' + tecnicoId).send({ activo: false }).expect(200);
    await tecnico.agente.get(api + '/autenticacion/sesion').expect(401);
    await supertest(app).post(api + '/autenticacion/login').set('Origin', origen).send({ email: 'tecnico@' + dominio, clave }).expect(401);
    await admin.agente.get(api + '/analisis/' + analisisId).expect(200);
    await mutar(otro, 'post', '/autenticacion/logout').expect(204);
    await otro.agente.get(api + '/autenticacion/sesion').expect(401);
    expect(otroId).toBeTruthy();
  });
});
