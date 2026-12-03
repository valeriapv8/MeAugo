import { crearApp } from './app.js';
import { config } from './configuracion/entorno.js';
import { db } from './adaptadores/salida/persistencia/prisma.js';

const servidor = crearApp().listen(config.PORT, '0.0.0.0', () => {
  console.info('API MeAugo disponible en el puerto', config.PORT);
});

for (const senal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(senal, () => {
    servidor.close(() => { void db.$disconnect(); });
  });
}
