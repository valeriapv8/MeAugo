import { randomUUID } from 'node:crypto';
import { access, mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import supertest from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearServicio } from '../src/app.js';
import { validarFirma } from '../src/formatos.js';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPioAAAAASUVORK5CYII=', 'base64');
let carpeta: string;
let servicio: Awaited<ReturnType<typeof crearServicio>>;
const metadatos = new Map<string, { mime: string; tamanio: number }>();
const interno = 'a'.repeat(48);

beforeEach(async () => {
  metadatos.clear();
  carpeta = await mkdtemp(join(tmpdir(), 'meaugo-archivos-test-'));
  servicio = await crearServicio({ uploads: carpeta, backend: 'http://backend.test', secreto: interno, limite: 1024, graciaHoras: 24 });
  vi.stubGlobal('fetch', vi.fn(async (url: URL, opciones: RequestInit) => {
    const headers = new Headers(opciones.headers);
    if (headers.get('x-meaugo-interno') !== interno) return new Response(null, { status: 403 });
    if (url.pathname.endsWith('/autorizar-carga')) {
      return new Response(null, { status: headers.get('x-csrf-token') ? 204 : 401 });
    }
    if (url.pathname.endsWith('/registrar')) {
      const datos = JSON.parse(String(opciones.body));
      metadatos.set(datos.id, datos);
      return new Response(null, { status: 201 });
    }
    if (url.pathname.endsWith('/huerfano')) return Response.json({ eliminar: !metadatos.has(url.pathname.split('/')[3]) });
    const datos = metadatos.get(url.pathname.split('/').at(-1) ?? '');
    return datos && headers.has('cookie') ? Response.json(datos) : new Response(null, { status: 404 });
  }));
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await rm(carpeta, { recursive: true, force: true });
});

describe('servicio multimedia', () => {
  it('reconoce el contenido y rechaza MIME discordante o prohibido', async () => {
    const ruta = join(carpeta, 'imagen.txt');
    await writeFile(ruta, png);
    expect(await validarFirma(ruta, 'image/png')).toBe(true);
    expect(await validarFirma(ruta, 'image/jpeg')).toBe(false);
    expect(await validarFirma(ruta, 'image/svg+xml')).toBe(false);
    await writeFile(ruta, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'));
    expect(await validarFirma(ruta, 'image/png')).toBe(false);
  });

  it('comprueba autorización antes de aceptar un archivo y valida tamaño y contenido', async () => {
    const app = supertest(servicio.app);
    await app.get('/salud').expect(200);
    await app.post('/media?destino=MUESTREO').attach('archivo', png, { filename: 'p.png', contentType: 'image/png' }).expect(401);
    await app.post('/media?destino=MUESTREO').set('x-csrf-token', 'token').attach('archivo', Buffer.alloc(1025), 'a.png').expect(413);
    await app.post('/media?destino=MUESTREO').set('x-csrf-token', 'token').attach('archivo', Buffer.from('invalid'), 'a.png').expect(415);
    const entradas = await readdir(join(carpeta, '.pendientes'));
    expect(entradas).toHaveLength(0);
  });

  it('usa identificadores propios, protege la descarga y soporta rangos', async () => {
    const app = supertest(servicio.app);
    const carga = await app.post('/media?destino=GALERIA').set('x-csrf-token', 'token')
      .attach('archivo', png, { filename: 'foto.png', contentType: 'image/png' }).expect(201);
    const ruta = '/media/' + carga.body.id;
    expect(carga.body).toMatchObject({ tamanio: png.length, mime: 'image/png' });
    await app.get(ruta).expect(404);
    const autorizado = await app.get(ruta).set('Cookie', 'sesion=valida').expect('Content-Type', /image\/png/).expect(200);
    expect(autorizado.body).toEqual(png);
    await app.get(ruta).set('Cookie', 'sesion=valida').set('Range', 'bytes=0-7').expect(206);
    await app.get('/media/%2e%2e%2fpackage.json').set('Cookie', 'sesion=valida').expect(400);
  });

  it('limpia un huérfano vencido y conserva un archivo asociado', async () => {
    const huerfano = randomUUID();
    const asociado = randomUUID();
    metadatos.set(asociado, { mime: 'image/png', tamanio: png.length });
    for (const id of [huerfano, asociado]) {
      await writeFile(join(carpeta, id), png);
      const antigua = new Date(Date.now() - 48 * 3600_000);
      await utimes(join(carpeta, id), antigua, antigua);
    }
    await servicio.limpiarHuerfanos();
    await expect(access(join(carpeta, huerfano))).rejects.toThrow();
    await expect(access(join(carpeta, asociado))).resolves.toBeUndefined();
  });
});
