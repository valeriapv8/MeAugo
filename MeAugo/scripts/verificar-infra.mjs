import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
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
const caLocal = existsSync('ssl/ca/ca.crt') ? 'ssl/ca/ca.crt' : 'ssl/fullchain.pem';
const ca = process.env.MEAUGO_MODO_TLS === 'publico' ? undefined : readFileSync(caLocal);
const servicios = ['proxy', 'balancer', 'frontend-publico-a', 'frontend-publico-b', 'frontend-admin', 'backend', 'archivos', 'db'];
const pausa = ms => new Promise(resolve => setTimeout(resolve, ms));

function docker(args) {
  return execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function solicitar(host, ruta, { seguro = true } = {}) {
  return new Promise((resolve, reject) => {
    const conexion = (seguro ? https : http)({
      hostname: host, port: seguro ? 443 : 80, path: ruta, ca, family: 4,
      lookup: usarDns ? undefined : (_host, _opciones, siguiente) => siguiente(null, ip, 4),
      timeout: 8000,
    }, respuesta => {
      const partes = [];
      respuesta.on('data', parte => partes.push(parte));
      respuesta.on('error', reject);
      respuesta.on('end', () => resolve({ estado: respuesta.statusCode, headers: respuesta.headers, cuerpo: Buffer.concat(partes) }));
    });
    conexion.on('timeout', () => conexion.destroy(new Error('Tiempo agotado en ' + host + ruta)));
    conexion.on('error', reject);
    conexion.end();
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


try {
  verificarServicios();
  await verificarHttps();
  if (process.argv.includes('--replica')) await verificarReplica();
  if (process.argv.includes('--persistencia')) throw new Error('Ejecuta npm run test:e2e para comprobar persistencia con vol?menes aislados.');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Falló la verificación.');
  process.exitCode = 1;
}
