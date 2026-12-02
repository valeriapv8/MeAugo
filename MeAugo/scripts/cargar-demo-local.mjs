import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const archivo = '.env.demo';
const hosts = parseEnv(readFileSync('.env', 'utf8'));
assert.ok((hosts.MEAUGO_PUBLIC_HOST ?? 'meaugo.test') === 'meaugo.test' && !process.env.COMPOSE_FILE,
  'Este script requiere el Compose local de MeAugo.');
const origenes = execFileSync('docker', ['compose', 'exec', '-T', 'backend', 'printenv', 'ALLOWED_ORIGINS'], { encoding: 'utf8' }).trim();
assert.ok(origenes.split(',').includes('https://admin.meaugo.test'), 'El backend debe usar los dominios locales.');

if (!existsSync(archivo)) {
  const secreta = () => randomBytes(30).toString('base64url');
  const credenciales = [
    'MEAUGO_VERIFICACION_ADMIN=admin@meaugo.test',
    'MEAUGO_VERIFICACION_CLAVE=' + secreta(),
    'DEMO_TECNICO_EMAIL=tecnico@meaugo.test',
    'DEMO_PASSWORD=' + secreta(), '',
  ].join('\n');
  writeFileSync(archivo, credenciales, { flag: 'wx', mode: 0o600 });
}
const datos = parseEnv(readFileSync(archivo, 'utf8'));
const entorno = { ...process.env, ...datos, ADMIN_EMAIL: datos.MEAUGO_VERIFICACION_ADMIN, ADMIN_PASSWORD: datos.MEAUGO_VERIFICACION_CLAVE };

execFileSync('docker', [
  'compose', 'exec', '-T', '-e', 'ADMIN_EMAIL', '-e', 'ADMIN_PASSWORD', 'backend', 'npm', 'run', 'bootstrap', '-w', 'backend',
], { stdio: 'inherit', env: entorno });
execFileSync('docker', [
  'compose', 'exec', '-T', '-e', 'NODE_ENV=development', '-e', 'DEMO_TECNICO_EMAIL', '-e', 'DEMO_PASSWORD', 'backend', 'npm', 'run', 'seed', '-w', 'backend',
], { stdio: 'inherit', env: entorno });
console.info('Las credenciales de demostración están en .env.demo.');
