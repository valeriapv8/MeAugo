import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const captura = process.argv.includes('--capturas');
const anchos = [360, 768, 1024, 1440];
const publico = 'https://meaugo.test';
const panel = 'https://admin.meaugo.test';
const demo = 'de010000-0000-4000-8000-000000000001';
const salida = 'de010000-0000-4000-8000-000000000002';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPioAAAAASUVORK5CYII=', 'base64');
const errores = [];
const navegador = await chromium.launch({
  channel: process.env.MEAUGO_PLAYWRIGHT_CHANNEL,
  args: ['--host-resolver-rules=MAP meaugo.test 127.0.0.1, MAP admin.meaugo.test 127.0.0.1', '--no-proxy-server'],
});

async function contexto() {
  const contexto = await navegador.newContext({ ignoreHTTPSErrors: true });
  const pagina = await contexto.newPage();
  pagina.on('pageerror', error => errores.push(error.message));
  pagina.setDefaultTimeout(10_000);
  return { contexto, pagina };
}

async function ver(pagina, url, titulo) {
  const respuesta = await pagina.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(respuesta.status(), 200, url);
  await pagina.getByRole('heading', { level: 1, name: titulo }).waitFor();
}

async function sinDesborde(pagina, vista, ancho) {
  const medidas = await pagina.evaluate(() => {
    const raiz = globalThis.document.documentElement;
    return { contenido: raiz.scrollWidth, visible: raiz.clientWidth };
  });
  assert.ok(medidas.contenido <= medidas.visible + 1, vista + ' desborda a ' + ancho + ' px');
  if (captura) await pagina.screenshot({ path: 'test-results/' + vista + '-' + ancho + '.png' });
}

async function autenticar(pagina, email, clave, titulo) {
  assert.ok(email && clave, 'Carga las credenciales de demostración para comprobar el panel.');
  await ver(pagina, panel, 'Iniciar sesión');
  await pagina.getByLabel('Correo electrónico').fill(email);
  await pagina.getByLabel('Contraseña').fill(clave);
  await pagina.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await pagina.getByRole('heading', { level: 1, name: titulo }).waitFor();
}

async function flujoDeCampo(visita, admin, tecnico) {
  await ver(tecnico, panel + '/salidas/' + salida + '/muestreo?cuerpo=' + demo, 'Registrar muestreo');
  await tecnico.getByLabel('Fecha de muestreo').fill('2026-04-17');
  await tecnico.getByLabel('Turbidez (NTU)', { exact: true }).fill('5');
  await tecnico.getByLabel('Ancho (m)', { exact: true }).fill('5');
  await tecnico.getByLabel('Profundidad media (m)', { exact: true }).fill('1.5');
  await tecnico.getByLabel('Velocidad media (m/s)', { exact: true }).fill('0.8');
  await tecnico.getByLabel('Observaciones').fill('Verificación local desde el formulario técnico.');
  const carga = tecnico.waitForResponse(respuesta => respuesta.url().includes('/media?destino=MUESTREO') && respuesta.request().method() === 'POST');
  await tecnico.getByLabel('Evidencias').setInputFiles({ name: 'verificacion.png', mimeType: 'image/png', buffer: png });
  const adjunto = await carga;
  assert.equal(adjunto.status(), 201, 'Carga de evidencia desde la interfaz');
  const archivo = await adjunto.json();
  await tecnico.getByRole('button', { name: 'Quitar archivo 1' }).waitFor();
  const registro = tecnico.waitForResponse(respuesta => respuesta.url().endsWith('/api/v1/analisis') && respuesta.request().method() === 'POST');
  await tecnico.getByRole('button', { name: 'Registrar análisis' }).click();
  const respuesta = await registro;
  assert.equal(respuesta.status(), 201, 'Registro de muestreo desde la interfaz');
  const analisis = await respuesta.json();
  assert.equal(analisis.caudal.caudal, 6);
  const evidencia = publico + '/media/' + archivo.id;
  const estadoPublico = () => visita.evaluate(async url => (await fetch(url)).status, evidencia);
  assert.equal(await estadoPublico(), 404);
  await ver(admin, panel + '/analisis/' + analisis.id, 'Detalle de análisis');
  await admin.getByRole('button', { name: 'Observar', exact: true }).click();
  await admin.getByLabel('Observaciones de revisión').fill('Evidencia comprobada en navegador.');
  await admin.getByRole('button', { name: 'Guardar observación' }).click();
  await admin.getByText('Observado', { exact: true }).waitFor();
  assert.equal(await estadoPublico(), 404);
  await admin.getByRole('button', { name: 'Publicar análisis' }).click();
  await admin.getByRole('button', { name: 'Publicar', exact: true }).click();
  await admin.getByText('Publicado', { exact: true }).waitFor();
  const visible = await visita.evaluate(async url => {
    const respuesta = await fetch(url);
    return { estado: respuesta.status, contenido: Array.from(new Uint8Array(await respuesta.arrayBuffer())) };
  }, evidencia);
  assert.equal(visible.estado, 200);
  assert.deepEqual(Buffer.from(visible.contenido), png);
  console.info('Registro técnico, carga, observación y publicación multimedia comprobados desde la interfaz.');
}

try {
  if (captura) mkdirSync('test-results', { recursive: true });
  const visita = await contexto();
  const admin = await contexto();
  const tecnico = await contexto();
  await autenticar(admin.pagina, process.env.MEAUGO_VERIFICACION_ADMIN, process.env.MEAUGO_VERIFICACION_CLAVE, 'Resumen de monitoreo');
  await autenticar(tecnico.pagina, process.env.DEMO_TECNICO_EMAIL, process.env.DEMO_PASSWORD, /Hola,/);
  await ver(visita.pagina, publico, /Conoce el estado/);
  const portada = await visita.pagina.evaluate(async () => {
    const respuesta = await fetch('/paisaje-titicaca.jpg');
    return { estado: respuesta.status, tipo: respuesta.headers.get('content-type') };
  });
  assert.deepEqual(portada, { estado: 200, tipo: 'image/jpeg' });
  for (const ancho of anchos) {
    for (const { pagina } of [visita, admin, tecnico]) await pagina.setViewportSize({ width: ancho, height: 900 });
    await ver(visita.pagina, publico, /Conoce el estado/);
    if (ancho === 360) {
      await visita.pagina.getByRole('button', { name: 'Abrir menú' }).click();
      await visita.pagina.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Mapa' }).waitFor();
      await visita.pagina.getByRole('button', { name: 'Cerrar menú' }).click();
    }
    await sinDesborde(visita.pagina, 'portal', ancho);
    await ver(visita.pagina, publico + '/cuerpos-de-agua/' + demo, 'Lago de demostración');
    await visita.pagina.getByRole('heading', { name: 'Historial de análisis publicados' }).waitFor();
    await visita.pagina.locator('.recharts-responsive-container').first().waitFor();
    await sinDesborde(visita.pagina, 'ficha', ancho);
    await ver(admin.pagina, panel, 'Resumen de monitoreo');
    await sinDesborde(admin.pagina, 'administrativo', ancho);
    await ver(tecnico.pagina, panel + '/salidas/' + salida + '/muestreo?cuerpo=' + demo, 'Registrar muestreo');
    await tecnico.pagina.getByLabel('Ancho (m)', { exact: true }).fill('5');
    await tecnico.pagina.getByLabel('Profundidad media (m)', { exact: true }).fill('1.5');
    await tecnico.pagina.getByLabel('Velocidad media (m/s)', { exact: true }).fill('0.8');
    await tecnico.pagina.getByText('6 m³/s', { exact: true }).waitFor();
    await sinDesborde(tecnico.pagina, 'tecnico', ancho);
    console.info(ancho + ' px · portal, ficha, panel administrativo y formulario técnico correctos.');
  }

  await ver(admin.pagina, panel + '/usuarios', 'Usuarios');
  await admin.pagina.getByRole('button', { name: 'Nuevo usuario' }).click();
  await admin.pagina.getByRole('dialog', { name: 'Nuevo usuario' }).waitFor();
  await admin.pagina.keyboard.press('Escape');
  await admin.pagina.getByRole('dialog').waitFor({ state: 'hidden' });
  await ver(admin.pagina, panel + '/cuerpos-agua', 'Cuerpos de agua');
  await admin.pagina.getByRole('row').filter({ hasText: 'Lago de demostración' }).getByRole('button', { name: 'Editar' }).click();
  const formulario = admin.pagina.getByRole('dialog', { name: 'Editar cuerpo de agua' });
  await formulario.waitFor();
  await formulario.locator('select[name="comunidadId"]:enabled').waitFor();
  assert.ok(await formulario.locator('select[name="comunidadId"]').inputValue(), 'La comunidad existente debe seguir seleccionada al editar.');
  await formulario.locator('.leaflet-marker-icon').waitFor();
  if (process.argv.includes('--flujo') && await formulario.locator('.miniaturas img').count() === 0) {
    const carga = admin.pagina.waitForResponse(respuesta => respuesta.url().includes('/media?destino=GALERIA') && respuesta.request().method() === 'POST');
    await formulario.getByLabel('Galería').setInputFiles('frontend-publico/public/paisaje-titicaca.jpg');
    assert.equal((await carga).status(), 201, 'Carga JPEG al editar la galería');
    await formulario.getByRole('button', { name: 'Quitar archivo 1' }).waitFor();
    const guardado = admin.pagina.waitForResponse(respuesta => respuesta.url().endsWith('/cuerpos-agua/' + demo) && respuesta.request().method() === 'PATCH');
    await formulario.getByRole('button', { name: 'Guardar' }).click();
    assert.equal((await guardado).status(), 200, 'Guardar un cuerpo de agua existente');
    await formulario.waitFor({ state: 'hidden' });
    await ver(visita.pagina, publico + '/cuerpos-de-agua/' + demo, 'Lago de demostración');
    await visita.pagina.locator('.galeria img').first().waitFor();
    console.info('Edición de cuerpo existente y galería JPEG comprobadas.');
  }
  await admin.pagina.keyboard.press('Escape');
  await ver(tecnico.pagina, panel + '/usuarios', 'Página no disponible');
  await ver(visita.pagina, publico + '/mapa', 'Mapa de cuerpos de agua');
  await visita.pagina.locator('.leaflet-container').waitFor();
  await visita.pagina.locator('.leaflet-marker-icon[title="Lago de demostración"]').waitFor();
  if (process.argv.includes('--flujo')) await flujoDeCampo(visita.pagina, admin.pagina, tecnico.pagina);
  assert.deepEqual(errores, [], 'Errores de ejecución en navegador');
  console.info('Navegación por rol, diálogo con teclado, mapa y cálculo de caudal verificados.');
} finally {
  await navegador.close();
}
