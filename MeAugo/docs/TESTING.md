# Pruebas y resultados

## Comandos

```powershell
npm ci
npm run generate -w backend
npm run lint
npm run typecheck
npm test
npm run test:coverage
node scripts/probar-integracion.mjs
npm run build
npx playwright install chromium
npm run test:e2e -- --capturas
node scripts/verificar-infra.mjs --usar-dns --replica
```

El script de integración crea y migra un PostgreSQL 16 temporal en un puerto dinámico. La suite exige host local y un nombre terminado en `_test`. El comando `npm run test:integration` usa una base aislada y ya migrada por medio de `TEST_DATABASE_URL`.

Playwright usa otro proyecto Compose, un puerto local temporal y volúmenes propios de PostgreSQL, multimedia y TLS. Crea datos de prueba en ese proyecto y los retira al finalizar. Para ver las capturas, abre `test-results/`. La verificación de disponibilidad detiene y restaura la réplica A del entorno local.

## Resultados del 3 de diciembre de 2026

| Nivel | Archivos | Casos aprobados | Fallidos | Duración | Evidencia |
| --- | ---: | ---: | ---: | --- | --- |
| Vitest backend | 3 | 36 | 0 | 0,97 s | Turbidez, caudal, fechas y casos de uso en memoria para campo, sesiones y multimedia |
| Vitest multimedia | 1 | 4 | 0 | 5,15 s | Validación de archivos, acceso y limpieza |
| Supertest con PostgreSQL 16 | 1 | 8 | 0 | 7,84 s | Roles, localidades, asignaciones, concurrencia, revisión, artículos, documentos y reportes |
| Playwright con Compose aislado | 1 | 1 | 0 | 16,12 s | Recorrido de tres roles, cuatro anchos, comunidad, cuerpo, salida, evidencia, observación, publicación e historial |

Después del recorrido Playwright se reiniciaron PostgreSQL y el servicio multimedia. Una consulta HTTPS con la CA temporal recuperó el análisis publicado y comprobó byte por byte la evidencia. La prueba también verificó la respuesta parcial HTTP 206.

La cobertura V8 sobre `src/dominio/` y `src/aplicacion/casos-uso/` fue **93,47 % de líneas**, **93,1 % de sentencias**, **91,25 % de ramas** y **94,28 % de funciones**. El dominio alcanzó el 100 % de líneas. El informe navegable queda en `backend/coverage/index.html`.

ESLint, TypeScript y la compilación de los cuatro proyectos finalizaron correctamente. `npm audit --omit=dev` informó cero vulnerabilidades en dependencias de ejecución. Rollup emitió avisos sobre comentarios de Zod y el controlador PostgreSQL emitió una advertencia de deprecación. Ambas ejecuciones finalizaron correctamente.

## Infraestructura y despliegue

- `verificar-infra.mjs --usar-dns --replica` comprobó los ocho servicios saludables, la redirección 308, los cuatro dominios vía `hosts`, ambas cabeceras y la continuidad con la réplica A detenida. La prueba restauró A y volvió a verificar las dos.
- `nginx -t` aprobó tanto en proxy como en balanceador. El catálogo local conservó los nueve cuerpos, 31 registros y nueve artículos. Se comprobaron inicio y cierre de sesión y permisos de ambos roles.
- `infra/ssl/generar-certs.sh` generó una CA local y firmó un certificado con los cuatro SAN. En dos ejecuciones temporales conservó la CA y el par. La instalación local conserva su certificado vigente, cuya clave y cuatro SAN se verificaron con OpenSSL.
- El runner Ubuntu 24.04 se construyó y verificó localmente. Reportó Docker 29.9.3, Compose 5.8.0 y GitHub Actions Runner 2.337.0.
- Actionlint aprobó ambos workflows y Compose validó el archivo de producción con dominios y variables de prueba. `smoke-despliegue.sh` aprobó localmente HTTPS, API, almacenamiento y balanceo.
- El registro del runner y la ejecución remota de CI/CD quedan pendientes de configuración del propietario. [Configuración](DEPLOYMENT.md#ci-y-runner-ubuntu)
