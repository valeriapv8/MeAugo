import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseEnv } from 'node:util';

const ssl = join('ssl', 'localhost');
const valor = () => randomBytes(48).toString('base64url');
const sinDocker = process.argv.includes('--sin-docker');

function ejecutar(programa, args, opciones = {}) {
  const resultado = spawnSync(programa, args, opciones);
  if (resultado.status !== 0) throw new Error(programa + ': ' + (resultado.error?.message ?? resultado.stderr?.toString()?.trim() ?? 'ejecución fallida'));
  return resultado.stdout;
}

if (!existsSync('.env')) {
  writeFileSync('.env', [
    'POSTGRES_USER=meaugo', 'POSTGRES_DB=meaugo', 'POSTGRES_PASSWORD=' + valor(),
    'JWT_SECRET=' + valor(), 'CSRF_SECRET=' + valor(), 'FILES_INTERNAL_SECRET=' + valor(),
    'PROXY_BIND_IP=127.0.0.1', 'MEAUGO_SSL_VOLUME=meaugo_ssl', '',
  ].join('\n'), { flag: 'wx', mode: 0o600 });
  console.info('Archivo .env local generado.');
}

mkdirSync(ssl, { recursive: true });
const cert = join(ssl, 'fullchain.pem');
const llave = join(ssl, 'privkey.pem');
if (existsSync(cert) !== existsSync(llave)) throw new Error('El directorio ssl contiene un par incompleto.');
if (!existsSync(cert)) {
  if (sinDocker) throw new Error('Se requiere Docker para crear la CA local y el certificado.');
  ejecutar('docker', [
    'run', '--rm', '-i', '--network', 'none', '--mount', 'type=bind,source=' + resolve(ssl) + ',target=/salida',
    '--entrypoint', 'sh', 'alpine/openssl:3.5.8', '-s',
  ], { input: readFileSync('infra/ssl/generar-certs.sh') });
  console.info('CA local y certificado HTTPS generados para localhost.');
}

if (!sinDocker) {
  const entorno = parseEnv(readFileSync('.env', 'utf8'));
  const volumen = process.env.MEAUGO_SSL_VOLUME ?? entorno.MEAUGO_SSL_VOLUME ?? 'meaugo_ssl';
  ejecutar('docker', ['volume', 'create', volumen]);
  const archivo = ejecutar('tar', ['-cf', '-', '-C', ssl, 'fullchain.pem', 'privkey.pem']);
  ejecutar('docker', [
    'run', '--rm', '-i', '--network', 'none', '-v', volumen + ':/certs', 'nginx:1.28-alpine',
    'sh', '-ec', [
      'umask 077; mkdir -p /certs/localhost; cd /certs/localhost',
      'nuevo=$(mktemp -d .meaugo.XXXXXXXX); trap \'rm -rf "$nuevo"\' EXIT',
      'tar -xf - -C "$nuevo"; test -s "$nuevo/fullchain.pem"; test -s "$nuevo/privkey.pem"',
      'if [ -e fullchain.pem ] || [ -e privkey.pem ]; then',
      '  cmp -s "$nuevo/fullchain.pem" fullchain.pem && cmp -s "$nuevo/privkey.pem" privkey.pem || { echo "El volumen ya tiene un certificado para localhost." >&2; exit 1; }',
      'else',
      '  chmod 0644 "$nuevo/fullchain.pem"; chmod 0600 "$nuevo/privkey.pem"',
      '  mv "$nuevo/fullchain.pem" "$nuevo/privkey.pem" .',
      'fi',
    ].join('\n'),
  ], { input: archivo });
  console.info('Certificados instalados en el volumen ' + volumen + '.');
}
