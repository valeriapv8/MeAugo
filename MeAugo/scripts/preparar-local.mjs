import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const ssl = 'ssl';
const valor = () => randomBytes(48).toString('base64url');
const dominios = ['meaugo.test', 'admin.meaugo.test', 'api.meaugo.test', 'media.meaugo.test'];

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
  const gitWindows = 'C:/Program Files/Git/usr/bin/openssl.exe';
  const openssl = process.env.MEAUGO_OPENSSL || (process.platform === 'win32' && existsSync(gitWindows) ? gitWindows : 'openssl');
  ejecutar(openssl, [
    'req', '-x509', '-newkey', 'rsa:3072', '-nodes', '-sha256', '-days', '365',
    '-subj', '/CN=meaugo.test', '-addext', 'subjectAltName=' + dominios.map(host => 'DNS:' + host).join(','),
    '-addext', 'basicConstraints=critical,CA:FALSE', '-addext', 'extendedKeyUsage=serverAuth',
    '-keyout', llave, '-out', cert,
  ]);
  console.info('Certificado TLS local generado para los cuatro dominios.');
}

if (!process.argv.includes('--sin-docker')) {
  const entorno = parseEnv(readFileSync('.env', 'utf8'));
  const volumen = process.env.MEAUGO_SSL_VOLUME ?? entorno.MEAUGO_SSL_VOLUME ?? 'meaugo_ssl';
  ejecutar('docker', ['volume', 'create', volumen]);
  const archivo = ejecutar('tar', ['-cf', '-', '-C', ssl, 'fullchain.pem', 'privkey.pem']);
  ejecutar('docker', [
    'run', '--rm', '-i', '--network', 'none', '-v', volumen + ':/certs', 'nginx:1.28-alpine',
    'sh', '-ec', 'umask 077; mkdir -p /certs/.nuevo; tar -xf - -C /certs/.nuevo; chmod 0644 /certs/.nuevo/fullchain.pem; chmod 0600 /certs/.nuevo/privkey.pem; mv /certs/.nuevo/fullchain.pem /certs/fullchain.pem; mv /certs/.nuevo/privkey.pem /certs/privkey.pem; rmdir /certs/.nuevo',
  ], { input: archivo });
  console.info('Certificados instalados en el volumen ' + volumen + '.');
}
