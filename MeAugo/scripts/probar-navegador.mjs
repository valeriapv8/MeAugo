import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

assert.match(process.env.COMPOSE_PROJECT_NAME ?? '', /^meaugo-e2e-[a-f0-9]{10}$/, 'Ejecuta npm run test:e2e para crear el entorno aislado.');
const captura = process.env.MEAUGO_E2E_CAPTURAS === '1';
const anchos = [360, 768, 1024, 1440];
const publico = 'http://localhost:' + process.env.MEAUGO_E2E_HTTP_PORT;
const panel = publico + '/admin';
const demo = 'de010000-0000-4000-8000-000000000001';
const salida = 'de010000-0000-4000-8000-000000000002';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPioAAAAASUVORK5CYII=', 'base64');
const errores = [];
const navegador = await chromium.launch({
  channel: process.env.MEAUGO_PLAYWRIGHT_CHANNEL,
  args: ['--no-proxy-server'],
});

async function contexto() {
  const contexto = await navegador.newContext();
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

function escritura(pagina, ruta, metodo = 'POST') {
  return pagina.waitForResponse(respuesta => new URL(respuesta.url()).pathname === '/api/v1' + ruta && respuesta.request().method() === metodo);
}

async function programarEnPanel(admin) {
  await ver(admin, panel + '/localidades/comunidades', 'Comunidades');
  await admin.getByRole('button', { name: 'Registrar comunidad' }).click();
  const comunidad = admin.getByRole('dialog');
  await comunidad.getByLabel('Departamento').selectOption({ label: 'La Paz' });
  await comunidad.getByLabel('Municipio').selectOption({ label: 'Copacabana' });
  await comunidad.getByLabel('Nombre').fill('Comunidad de prueba Playwright');
  const alta = escritura(admin, '/comunidades');
  await comunidad.getByRole('button', { name: 'Guardar', exact: true }).click();
  assert.equal((await alta).status(), 201);
  await comunidad.waitFor({ state: 'hidden' });

  await ver(admin, panel + '/cuerpos-agua', 'Cuerpos de agua');
  await admin.getByRole('button', { name: 'Registrar cuerpo de agua' }).click();
  const cuerpo = admin.getByRole('dialog');
  await cuerpo.getByLabel('Departamento').selectOption({ label: 'La Paz' });
  await cuerpo.getByLabel('Municipio').selectOption({ label: 'Copacabana' });
  await cuerpo.locator('select[name="comunidadId"]').selectOption({ label: 'Comunidad de prueba Playwright' });
  await cuerpo.getByLabel('Nombre', { exact: true }).fill('Lago de prueba Playwright');
  await cuerpo.locator('select[name="tipo"]').selectOption('LAGO');
  await cuerpo.getByLabel('Descripción').fill('Registro reproducible de la prueba de navegador.');
  await cuerpo.getByLabel('Latitud').fill('-16.16');
  await cuerpo.getByLabel('Longitud').fill('-69.09');
  const galeria = admin.waitForResponse(r => r.url().includes('/media?destino=GALERIA') && r.request().method() === 'POST');
  await cuerpo.getByLabel('Galería').setInputFiles('frontend-publico/public/paisaje-titicaca.jpg');
  assert.equal((await galeria).status(), 201);
  await cuerpo.getByRole('button', { name: 'Quitar archivo 1' }).waitFor();
  const guardar = escritura(admin, '/cuerpos-agua');
  await cuerpo.getByRole('button', { name: 'Guardar', exact: true }).click();
  const respuestaCuerpo = await guardar;
  assert.equal(respuestaCuerpo.status(), 201);
  const { id: cuerpoId } = await respuestaCuerpo.json();
  await cuerpo.waitFor({ state: 'hidden' });

  await ver(admin, panel + '/salidas', 'Salidas de campo');
  await admin.getByRole('button', { name: 'Programar salida', exact: true }).click();
  const salidaNueva = admin.getByRole('dialog');
  await salidaNueva.getByLabel('Fecha inicial').fill('2026-04-17');
  await salidaNueva.getByLabel('Fecha final').fill('2026-04-18');
  await salidaNueva.getByLabel('Descripción').fill('Salida de prueba Playwright');
  await salidaNueva.getByRole('checkbox', { name: 'Técnico de demostración' }).check();
  await salidaNueva.getByRole('checkbox', { name: 'Lago de prueba Playwright' }).check();
  const programar = escritura(admin, '/salidas');
  await salidaNueva.getByRole('button', { name: 'Programar', exact: true }).click();
  const respuestaSalida = await programar;
  assert.equal(respuestaSalida.status(), 201);
  const { id: salidaId } = await respuestaSalida.json();
  return { cuerpoId, salidaId };
}

async function flujoDeCampo(visita, admin, tecnico, { cuerpoId, salidaId }) {
  await ver(tecnico, panel + '/salidas', 'Mis salidas asignadas');
  await tecnico.getByText('Salida de prueba Playwright', { exact: true }).waitFor();
  await ver(admin, panel + '/analisis', 'Análisis de muestreo');
  assert.equal(await admin.getByRole('button', { name: 'Registrar muestreo' }).count(), 0);
  await ver(tecnico, panel + '/analisis?salida=' + salidaId, 'Mis análisis');
  await tecnico.getByText('No hay registros para los filtros seleccionados.').waitFor();
  assert.equal(await tecnico.getByRole('navigation', { name: 'Paginación' }).count(), 0);
  await tecnico.getByRole('button', { name: 'Registrar muestreo' }).click();
  const elegirSalida = tecnico.getByRole('dialog', { name: 'Elegir salida de campo' });
  await elegirSalida.getByRole('article').filter({ hasText: 'Salida de prueba Playwright' })
    .getByRole('link', { name: 'Elegir salida' }).click();
  await tecnico.getByRole('heading', { level: 1, name: 'Registrar muestreo' }).waitFor();
  assert.equal(await tecnico.locator('select[name="cuerpoId"]').inputValue(), cuerpoId);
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
  await tecnico.getByRole('heading', { level: 1, name: 'Mis análisis' }).waitFor();
  const registroNuevo = tecnico.getByRole('article').filter({ hasText: 'Lago de prueba Playwright' });
  await registroNuevo.getByText('Pendiente', { exact: true }).waitFor();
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
  assert.equal(await visita.evaluate(async url => {
    const respuesta = await fetch(url, { headers: { Range: 'bytes=0-7' } });
    return respuesta.status;
  }, evidencia), 206);
  await ver(visita, publico + '/cuerpos-de-agua/' + cuerpoId, 'Lago de prueba Playwright');
  await visita.locator('.galeria img').first().waitFor();
  const historial = visita.locator('section').filter({ has: visita.getByRole('heading', { name: 'Historial de análisis publicados' }) });
  await historial.locator('summary').first().click();
  await historial.getByText('6 m³/s', { exact: true }).waitFor();
  await ver(admin, panel + '/reportes', 'Reportes por comunidad');
  await admin.getByRole('row').filter({ hasText: 'Comunidad de prueba Playwright' }).waitFor();
  writeFileSync(process.env.MEAUGO_E2E_RESULTADO, JSON.stringify({ cuerpoId, analisisId: analisis.id, archivoId: archivo.id, png: png.toString('base64') }));
  console.info('Registro técnico, carga, observación y publicación multimedia comprobados desde la interfaz.');
}

try {
  if (captura) mkdirSync('test-results', { recursive: true });
  const visita = await contexto();
  const admin = await contexto();
  const tecnico = await contexto();
  await autenticar(admin.pagina, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, 'Resumen de monitoreo');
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
  if (await formulario.locator('.miniaturas img').count() === 0) {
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
  const programacion = await programarEnPanel(admin.pagina);
  await flujoDeCampo(visita.pagina, admin.pagina, tecnico.pagina, programacion);
  assert.deepEqual(errores, [], 'Errores de ejecución en navegador');
  console.info('Navegación por rol, diálogo con teclado, mapa y cálculo de caudal verificados.');
} finally {
  await navegador.close();
}
