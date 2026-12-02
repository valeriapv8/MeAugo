import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const nombre = 'meaugo-pruebas-' + randomBytes(5).toString('hex');
const clave = randomBytes(32).toString('hex');
const base = 'meaugo_test';
const entorno = { ...process.env, POSTGRES_PASSWORD: clave };
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const pausa = (ms) => new Promise(resolve => setTimeout(resolve, ms));
let iniciado = false;

function docker(args) {
  return execFileSync('docker', args, { env: entorno, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function ejecutar(args, env) {
  const resultado = spawnSync(npm, args, { stdio: 'inherit', env, shell: process.platform === 'win32' });
  if (resultado.status !== 0) throw new Error('Falló npm ' + args.join(' '));
}

try {
  docker(['run', '-d', '--rm', '--name', nombre, '-e', 'POSTGRES_PASSWORD', '-e', 'POSTGRES_DB=' + base, '-p', '127.0.0.1::5432', 'postgres:16-bookworm']);
  iniciado = true;
  let disponible = false;
  for (let intento = 0; intento < 30; intento++) {
    try {
      docker(['exec', nombre, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres', '-d', base]);
      disponible = true;
      break;
    } catch { await pausa(1000); }
  }
  if (!disponible) throw new Error('La base de pruebas no inició en el tiempo esperado.');
  const puerto = docker(['port', nombre, '5432/tcp']).split(':').at(-1);
  const url = 'postgresql://postgres:' + clave + '@127.0.0.1:' + puerto + '/' + base + '?schema=public';
  ejecutar(['run', 'migrate', '-w', 'backend'], { ...process.env, DATABASE_URL: url });
  ejecutar(['run', 'test:integration'], { ...process.env, TEST_DATABASE_URL: url });
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Falló la verificación de integración.');
  process.exitCode = 1;
} finally {
  if (iniciado) {
    try { docker(['stop', nombre]); }
    catch { console.error('No se pudo detener el contenedor de prueba ' + nombre); process.exitCode = 1; }
  }
}
