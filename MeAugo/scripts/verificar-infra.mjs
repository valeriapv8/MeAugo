import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { request as http } from 'node:http';
import { request as https } from 'node:https';

const dominios = {
  publico: process.env.MEAUGO_PUBLIC_HOST ?? 'meaugo.test',
  admin: process.env.MEAUGO_ADMIN_HOST ?? 'admin.meaugo.test',
  api: process.env.MEAUGO_API_HOST ?? 'api.meaugo.test',
  media: process.env.MEAUGO_MEDIA_HOST ?? 'media.meaugo.test',
};
const usarDns = process.argv.includes('--usar-dns');
const ip = process.env.MEAUGO_SMOKE_IP ?? '127.0.0.1';
const ca = process.env.MEAUGO_MODO_TLS === 'publico' ? undefined : readFileSync('ssl/fullchain.pem');
const servicios = ['proxy', 'balancer', 'frontend-publico-a', 'frontend-publico-b', 'frontend-admin', 'backend', 'archivos', 'db'];
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPioAAAAASUVORK5CYII=', 'base64');
const pausa = ms => new Promise(resolve => setTimeout(resolve, ms));

function docker(args, env = process.env) {
  return execFileSync('docker', args, { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function solicitar(host, ruta, { seguro = true, metodo = 'GET', headers = {}, datos } = {}) {
  return new Promise((resolve, reject) => {
    const conexion = (seguro ? https : http)({
      hostname: host, port: seguro ? 443 : 80, path: ruta, method: metodo, ca, family: 4,
      lookup: usarDns ? undefined : (_host, _opciones, siguiente) => siguiente(null, ip, 4),
      headers: { ...headers, ...(datos ? { 'content-length': Buffer.byteLength(datos) } : {}) },
      timeout: 8000,
    }, respuesta => {
      const partes = [];
      respuesta.on('data', parte => partes.push(parte));
      respuesta.on('error', reject);
      respuesta.on('end', () => resolve({ estado: respuesta.statusCode, headers: respuesta.headers, cuerpo: Buffer.concat(partes) }));
    });
    conexion.on('timeout', () => conexion.destroy(new Error('Tiempo agotado en ' + host + ruta)));
    conexion.on('error', reject);
    conexion.end(datos);
  });
}

const json = respuesta => JSON.parse(respuesta.cuerpo.toString('utf8'));
const api = '/api/v1';

function estado(respuesta, esperado, ruta) {
  assert.equal(respuesta.estado, esperado, ruta + ' devolvió HTTP ' + respuesta.estado + ' en vez de ' + esperado);
}

function contenedores() {
  const salida = docker(['compose', 'ps', '--format', 'json']);
  if (!salida) return [];
  return salida.startsWith('[') ? JSON.parse(salida) : salida.split(/\r?\n/).map(linea => JSON.parse(linea));
}

function verificarServicios() {
  const activos = contenedores();
  assert.deepEqual(activos.map(item => item.Service).sort(), [...servicios].sort(), 'Topología de ocho servicios');
  for (const item of activos) {
    assert.equal(item.Health, 'healthy', item.Service + ' no está saludable');
    const publicados = (item.Publishers ?? []).filter(p => p.PublishedPort > 0).map(p => p.PublishedPort).sort((a, b) => a - b);
    assert.deepEqual(publicados, item.Service === 'proxy' ? [80, 443] : [], 'Puertos publicados de ' + item.Service);
  }
  const imgs = docker(['inspect', '--format', '{{.Image}}', 'meaugo-public-a', 'meaugo-public-b']).split(/\r?\n/);
  assert.equal(imgs[0], imgs[1], 'Las dos réplicas deben usar la misma imagen');
}

async function verificarHttps() {
  const redireccion = await solicitar(dominios.publico, '/', { seguro: false });
  estado(redireccion, 308, 'HTTP público');
  assert.equal(redireccion.headers.location, 'https://' + dominios.publico + '/');
  const [salud, relativo, panel, media] = await Promise.all([
    solicitar(dominios.api, api + '/salud'), solicitar(dominios.publico, api + '/salud'),
    solicitar(dominios.admin, '/usuarios'), solicitar(dominios.media, '/salud'),
  ]);
  estado(salud, 200, 'API por dominio');
  estado(relativo, 200, 'API por mismo origen');
  estado(panel, 200, 'Fallback SPA administrativo');
  estado(media, 200, 'Salud multimedia');
  assert.equal(json(salud).postgres, 'ok');
  assert.equal(json(relativo).postgres, 'ok');
  assert.match(panel.cuerpo.toString(), /Panel de monitoreo/);
  assert.equal(json(media).almacenamiento, 'ok');
  const cabeceras = new Set();
  for (let i = 0; i < 6; i++) {
    const respuesta = await solicitar(dominios.publico, '/');
    estado(respuesta, 200, 'Portal');
    cabeceras.add(respuesta.headers['x-served-by']);
  }
  assert.deepEqual([...cabeceras].sort(), ['frontend-publico-a', 'frontend-publico-b']);
  console.info('Ocho servicios, redirección HTTP, cuatro dominios TLS y ambas réplicas verificados.');
}

async function esperar(condicion, mensaje) {
  for (let i = 0; i < 40; i++) {
    try { if (await condicion()) return; } catch { /* El servicio todavía está iniciando. */ }
    await pausa(750);
  }
  throw new Error(mensaje);
}

async function verificarReplica() {
  try {
    docker(['compose', 'stop', 'frontend-publico-a']);
    await esperar(async () => {
      const respuesta = await solicitar(dominios.publico, '/');
      return respuesta.estado === 200 && respuesta.headers['x-served-by'] === 'frontend-publico-b';
    }, 'La réplica B no atendió solicitudes con A detenida.');
    console.info('Réplica B disponible con A detenida.');
  } finally {
    docker(['compose', 'up', '-d', '--no-deps', '--no-build', '--force-recreate', 'frontend-publico-a']);
    await esperar(() => contenedores().some(item => item.Service === 'frontend-publico-a' && item.Health === 'healthy'), 'La réplica A no volvió a estar saludable.');
  }
  await verificarHttps();
}

async function login(email, clave) {
  const respuesta = await solicitar(dominios.admin, api + '/autenticacion/login', {
    metodo: 'POST', headers: { origin: 'https://' + dominios.admin, 'content-type': 'application/json' }, datos: JSON.stringify({ email, clave }),
  });
  estado(respuesta, 200, 'Inicio de sesión de prueba');
  const cookie = respuesta.headers['set-cookie'][0];
  for (const atributo of [/HttpOnly/i, /Secure/i, /SameSite=Lax/i]) assert.match(cookie, atributo);
  return { cookie: cookie.split(';')[0], csrf: json(respuesta).csrfToken };
}

function mutar(sesion, metodo, ruta, contenido, tipo = 'application/json') {
  return solicitar(dominios.admin, ruta, { metodo, headers: {
    origin: 'https://' + dominios.admin, 'content-type': tipo, cookie: sesion.cookie, 'x-csrf-token': sesion.csrf,
  }, datos: tipo === 'application/json' ? JSON.stringify(contenido) : contenido });
}

async function crear(sesion, ruta, datos) {
  const respuesta = await mutar(sesion, 'POST', api + ruta, datos);
  estado(respuesta, 201, ruta);
  return json(respuesta);
}

async function subir(sesion, mime, datos, esperado) {
  const limite = 'MeAugo' + randomBytes(12).toString('hex');
  const cuerpo = Buffer.concat([
    Buffer.from('--' + limite + '\r\nContent-Disposition: form-data; name="archivo"; filename="verificacion.png"\r\nContent-Type: ' + mime + '\r\n\r\n'),
    datos, Buffer.from('\r\n--' + limite + '--\r\n'),
  ]);
  const respuesta = await mutar(sesion, 'POST', '/media?destino=MUESTREO', cuerpo, 'multipart/form-data; boundary=' + limite);
  estado(respuesta, esperado, 'Carga multimedia');
  return json(respuesta);
}

async function verificarPersistencia() {
  assert.ok(Object.values(dominios).every(host => host.endsWith('meaugo.test')) && ip === '127.0.0.1',
    'La verificación con escritura requiere el despliegue local de MeAugo.');
  const admin = await login(process.env.MEAUGO_VERIFICACION_ADMIN, process.env.MEAUGO_VERIFICACION_CLAVE);
  const identificador = randomUUID().slice(0, 8);
  const email = 'tecnico-' + identificador + '@meaugo.test';
  const clave = randomBytes(24).toString('hex');
  const tecnico = await crear(admin, '/usuarios', { nombre: 'Técnico verificación ' + identificador, email, clave, rol: 'TECNICO' });
  const dep = await crear(admin, '/departamentos', { nombre: 'Verificación local ' + identificador });
  const municipio = await crear(admin, '/municipios', { nombre: 'Municipio de verificación', departamentoId: dep.id });
  const comunidad = await crear(admin, '/comunidades', { nombre: 'Comunidad de verificación', municipioId: municipio.id });
  const cuerpo = await crear(admin, '/cuerpos-agua', { nombre: 'Río de verificación ' + identificador, descripcion: 'Registro local de verificación de infraestructura.',
    tipo: 'RIO', comunidadId: comunidad.id, latitud: -16.5, longitud: -68.1 });
  const salida = await crear(admin, '/salidas', { fechaInicio: '2026-03-11', fechaFinal: '2026-03-12', descripcion: 'Verificación de persistencia',
    tecnicos: [tecnico.id], cuerpos: [cuerpo.id] });
  const sesionTecnico = await login(email, clave);
  await subir(sesionTecnico, 'image/png', Buffer.from('Formato inválido'), 415);
  const archivo = await subir(sesionTecnico, 'image/png', png, 201);
  const rutaArchivo = '/media/' + archivo.id;
  const analisis = await crear(sesionTecnico, '/analisis', { salidaId: salida.id, cuerpoId: cuerpo.id, fechaMuestreo: '2026-03-11',
    turbidez: 5, caudal: { ancho: 5, profundidad: 1.5, velocidad: .8 }, archivos: [archivo.id] });
  estado(await solicitar(dominios.publico, rutaArchivo), 404, 'Archivo pendiente');
  estado(await solicitar(dominios.admin, rutaArchivo, { headers: { cookie: sesionTecnico.cookie } }), 200, 'Archivo técnico autorizado');
  const ruta = api + '/analisis/' + analisis.id + '/revision';
  estado(await mutar(admin, 'PATCH', ruta, { estado: 'OBSERVADO', comentario: 'Evidencia revisada.' }), 200, 'Observación');
  estado(await solicitar(dominios.publico, rutaArchivo), 404, 'Archivo observado');
  estado(await mutar(admin, 'PATCH', ruta, { estado: 'PUBLICADO' }), 200, 'Publicación');
  estado(await solicitar(dominios.media, rutaArchivo, { headers: { range: 'bytes=0-7' } }), 206, 'Rango multimedia');
  const antes = await solicitar(dominios.publico, rutaArchivo);
  estado(antes, 200, 'Archivo publicado');
  assert.deepEqual(antes.cuerpo, png);
  docker(['compose', 'restart', 'db', 'archivos']);
  const historial = api + '/publico/cuerpos-agua/' + cuerpo.id + '/analisis';
  await esperar(async () => {
    const persistido = await solicitar(dominios.publico, historial);
    return persistido.estado === 200 && json(persistido).datos[0]?.id === analisis.id;
  }, 'No se recuperó el análisis tras reiniciar PostgreSQL.');
  await esperar(async () => {
    const persistido = await solicitar(dominios.media, rutaArchivo);
    return persistido.estado === 200 && persistido.cuerpo.equals(png);
  }, 'No se recuperó el archivo tras reiniciar el servicio multimedia.');
  const resultado = json(await solicitar(dominios.publico, historial)).datos[0];
  assert.equal(resultado.caudal.area, 7.5);
  assert.equal(resultado.caudal.caudal, 6);
  assert.equal(resultado.turbidez.clasificacion, 'LIGERAMENTE_TURBIA');
  await esperar(() => servicios.every(nombre => contenedores().some(item => item.Service === nombre && item.Health === 'healthy')), 'Algún servicio sigue sin estar saludable.');
  console.info('Privacidad pendiente/observado, publicación, rango de bytes y persistencia en PostgreSQL y multimedia verificados.');
}

try {
  verificarServicios();
  await verificarHttps();
  if (process.argv.includes('--replica')) await verificarReplica();
  if (process.argv.includes('--persistencia')) {
    assert.ok(process.env.MEAUGO_VERIFICACION_ADMIN && process.env.MEAUGO_VERIFICACION_CLAVE, 'Configura las credenciales locales de verificación.');
    await verificarPersistencia();
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Falló la verificación.');
  process.exitCode = 1;
}
