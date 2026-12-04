import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:https';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const proyecto = 'meaugo-e2e-' + randomBytes(5).toString('hex');
const volumenTls = proyecto + '-ssl';
const secreto = () => randomBytes(32).toString('hex');

async function puertoLocal() {
  const servidor = createServer();
  await new Promise((resolver, rechazar) => servidor.listen(0, '127.0.0.1', resolver).once('error', rechazar));
  const { port } = servidor.address();
  await new Promise((resolver, rechazar) => servidor.close(error => error ? rechazar(error) : resolver()));
  return String(port);
}

const [puerto, puertoHttp] = await Promise.all([puertoLocal(), puertoLocal()]);
assert.notEqual(puerto, puertoHttp);
const entorno = {
  ...process.env,
  COMPOSE_PROJECT_NAME: proyecto,
  MEAUGO_E2E_PORT: puerto, MEAUGO_E2E_HTTP_PORT: puertoHttp, MEAUGO_SSL_VOLUME: volumenTls,
  MEAUGO_PUBLIC_HOST: 'localhost',
  MEAUGO_VERSION: 'e2e', MEAUGO_HSTS: '0',
  POSTGRES_USER: 'meaugo_e2e', POSTGRES_DB: 'meaugo_e2e_test', POSTGRES_PASSWORD: secreto(),
  JWT_SECRET: secreto(), CSRF_SECRET: secreto(), FILES_INTERNAL_SECRET: secreto(),
  ADMIN_EMAIL: 'admin@meaugo.test', ADMIN_PASSWORD: secreto(),
  DEMO_TECNICO_EMAIL: 'tecnico@meaugo.test', DEMO_PASSWORD: secreto(),
};
const tmp = mkdtempSync(join(tmpdir(), 'meaugo-e2e-'));
const archivoEnv = join(tmp, 'compose.env');
const resultado = join(tmp, 'resultado.json');
entorno.MEAUGO_E2E_RESULTADO = resultado;
entorno.MEAUGO_E2E_CAPTURAS = process.argv.includes('--capturas') ? '1' : '0';
writeFileSync(archivoEnv, '', { flag: 'wx' });
const opciones = ['compose', '-p', proyecto, '--env-file', archivoEnv, '-f', 'compose.yaml', '-f', 'compose.e2e.yaml'];
const docker = (args, opcionesEjecutar = {}) => execFileSync('docker', args, {
  env: entorno, stdio: 'inherit', ...opcionesEjecutar,
});
const compose = args => docker([...opciones, ...args]);

function solicitar(ca, path) {
  return new Promise((resolver, rechazar) => {
    const peticion = request({ host: '127.0.0.1', port: Number(puerto), servername: 'localhost',
      headers: { host: 'localhost' }, ca, path, timeout: 5000 }, respuesta => {
      const bloques = [];
      respuesta.on('data', bloque => bloques.push(bloque)).on('error', rechazar).on('end', () => {
        resolver({ estado: respuesta.statusCode, cuerpo: Buffer.concat(bloques) });
      });
    });
    peticion.on('timeout', () => peticion.destroy(new Error('Tiempo agotado en HTTPS de pruebas.')));
    peticion.on('error', rechazar).end();
  });
}

let stack = false;
let ssl = false;
try {
  compose(['config', '--quiet']);
  docker(['volume', 'create', volumenTls]);
  ssl = true;
  const certificado = docker([
    'run', '--rm', '-i', '--network', 'none', '--entrypoint', 'sh', 'alpine/openssl:3.5.8',
    '-ec', 'mkdir -p /salida; sh -s >&2; tar -cf - -C /salida fullchain.pem privkey.pem ca/ca.crt',
  ], {
    stdio: ['pipe', 'pipe', 'pipe'], input: readFileSync('infra/ssl/generar-certs.sh'),
  });
  const ca = execFileSync('tar', ['-xOf', '-', 'ca/ca.crt'], { input: certificado });
  docker(['run', '--rm', '-i', '--network', 'none', '-v', volumenTls + ':/certs', 'nginx:1.28-alpine',
    'sh', '-ec', 'umask 077; mkdir -p /certs/localhost; tar -xf - -C /certs/localhost fullchain.pem privkey.pem'],
    { input: certificado, stdio: ['pipe', 'inherit', 'inherit'] });
  stack = true;
  compose(['up', '-d', '--build', '--wait', '--wait-timeout', '180']);
  compose(['exec', '-T', '-e', 'ADMIN_EMAIL', '-e', 'ADMIN_PASSWORD', 'backend', 'npm', 'run', 'bootstrap', '-w', 'backend']);
  compose(['exec', '-T', '-e', 'NODE_ENV=development', '-e', 'DEMO_TECNICO_EMAIL', '-e', 'DEMO_PASSWORD',
    'backend', 'npm', 'run', 'seed', '-w', 'backend']);
  execFileSync(process.execPath, ['--test', 'scripts/probar-navegador.mjs'], { env: entorno, stdio: 'inherit' });
  const datos = JSON.parse(readFileSync(resultado, 'utf8'));
  compose(['restart', 'db', 'archivos']);
  compose(['up', '-d', '--no-build', '--wait', '--wait-timeout', '90']);
  const persistido = await solicitar(ca, '/api/v1/publico/cuerpos-agua/' + datos.cuerpoId + '/analisis');
  assert.equal(persistido.estado, 200);
  assert.equal(JSON.parse(persistido.cuerpo).datos[0].id, datos.analisisId);
  const multimedia = await solicitar(ca, '/media/' + datos.archivoId);
  assert.equal(multimedia.estado, 200);
  assert.deepEqual(multimedia.cuerpo, Buffer.from(datos.png, 'base64'));
  console.info('Análisis y bytes multimedia recuperados tras reiniciar los servicios de prueba. HTTPS validado con la CA temporal.');
} catch (error) {
  process.exitCode = 1;
  if (stack) {
    try { compose(['ps', '--all']); } catch { /* Conservar el estado de fallo original. */ }
  }
  console.error(error.stderr?.toString() || error.message);
} finally {
  if (stack) {
    try {
      compose(['down']);
      for (const sufijo of ['postgres_data', 'media_data']) {
        const volumen = proyecto + '_' + sufijo;
        const propietario = docker(['volume', 'inspect', '--format', '{{index .Labels "com.docker.compose.project"}}', volumen],
          { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        assert.equal(propietario, proyecto);
        docker(['volume', 'rm', volumen]);
      }
    } catch {
      console.error('Revisa la limpieza del proyecto temporal ' + proyecto + '.');
      process.exitCode = 1;
    }
  }
  if (ssl) docker(['volume', 'rm', volumenTls]);
  rmSync(archivoEnv, { force: true });
  rmSync(resultado, { force: true });
}
