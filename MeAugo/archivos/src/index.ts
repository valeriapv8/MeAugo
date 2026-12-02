import { z } from 'zod';
import { crearServicio } from './app.js';

const config = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  UPLOAD_DIR: z.string().min(1).default('/app/uploads'),
  BACKEND_URL: z.url().default('http://backend:3000'),
  FILES_INTERNAL_SECRET: z.string().min(32),
  UPLOAD_MAX_BYTES: z.coerce.number().int().min(1).max(80 * 1024 * 1024).default(50 * 1024 * 1024),
  ORPHAN_GRACE_HOURS: z.coerce.number().int().positive().default(24),
}).parse(process.env);

const { app, limpiarHuerfanos } = await crearServicio({
  uploads: config.UPLOAD_DIR, backend: config.BACKEND_URL, secreto: config.FILES_INTERNAL_SECRET,
  limite: config.UPLOAD_MAX_BYTES, graciaHoras: config.ORPHAN_GRACE_HOURS,
});
const servidor = app.listen(config.PORT, '0.0.0.0', () => {
  console.info('Servicio multimedia disponible en el puerto', config.PORT);
});

let limpiando = false;
const tarea = setInterval(() => {
  if (limpiando) return;
  limpiando = true;
  void limpiarHuerfanos().catch(() => console.error('Se reintentará la limpieza multimedia.'))
    .finally(() => { limpiando = false; });
}, 30 * 60_000);
tarea.unref();

for (const senal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(senal, () => { clearInterval(tarea); servidor.close(); });
}
