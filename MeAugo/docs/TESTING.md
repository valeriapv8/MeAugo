# Pruebas y resultados

## Comandos reproducibles

```powershell
npm ci
npm run generate -w backend
npm run lint
npm run typecheck
npm test
node scripts/probar-integracion.mjs
npm run build
docker compose config --quiet
docker compose up -d --build --wait
node scripts/verificar-infra.mjs
```

El script de integración inicia un contenedor PostgreSQL 16 temporal con una base `meaugo_test`, un puerto local y una contraseña aleatoria. Aplica la migración, ejecuta Supertest contra Express y detiene el contenedor al terminar. El comando `npm run test:integration` también permite usar una base aislada y migrada con `TEST_DATABASE_URL`. La suite exige un host local y una base con sufijo `_test`.

## Infraestructura y navegador

Ejecuta estas pruebas sobre el despliegue local con los datos de demostración.

```powershell
node --env-file=.env.demo scripts/verificar-infra.mjs --replica --persistencia
npx playwright install chromium
node --env-file=.env.demo scripts/probar-navegador.mjs --capturas --flujo
```

La prueba de réplica detiene A y comprueba que el portal sigue respondiendo por B. Después recrea A y vuelve a comprobar ambas. La prueba de persistencia crea registros de verificación y reinicia PostgreSQL y archivos. El modo `--flujo` del navegador agrega un muestreo de verificación al registro de demostración y carga una foto si su galería está vacía. Ejecuta estas variantes sobre el despliegue local de desarrollo.

La verificación TLS conecta mediante una dirección local y valida el certificado para cada nombre. Pasa `--usar-dns` después de configurar el archivo `hosts` de Windows. Chromium usa una resolución local para los dos frontends. Las capturas se guardan bajo `test-results/`.

## Resultado local

| Verificación | Resultado observado |
| --- | --- |
| TypeScript y compilación | Backend, microservicio, frontend administrativo y portal público compilaron. |
| Lint y auditoría npm | ESLint finalizó correctamente y el registro de npm devolvió 0 vulnerabilidades para el lockfile revisado. |
| Vitest | 27 pruebas de dominio y 4 de archivos aprobaron. |
| Supertest y PostgreSQL 16 | 7 pruebas aprobaron. Incluyen roles, sesión, localidades, asignaciones, privacidad, publicación, reportes y concurrencia. |
| Docker | Los ocho servicios alcanzaron estado saludable. Solo el proxy publicó 80 y 443. Las réplicas usaron la misma imagen. |
| HTTPS y red | Se comprobó la redirección 308, la validación TLS de cuatro dominios locales, la salud de PostgreSQL y la del almacenamiento multimedia. |
| Balanceo | El proxy devolvió ambas cabeceras `X-Served-By`. B atendió con A detenida y ambas volvieron a responder después de recrear A. |
| Persistencia | Se recuperó el análisis guardado tras reiniciar PostgreSQL y se comparó el archivo byte a byte tras reiniciar el servicio multimedia. |
| Navegador | Chromium comprobó portal, ficha, panel administrativo y formulario técnico a 360, 768, 1024 y 1440 px. También comprobó teclado, navegación por rol, mapa y cálculo de caudal. |
| Flujo desde la interfaz | Se comprobó que el editor conserva la comunidad, admite una galería JPEG y guarda el cuerpo existente. El técnico registró un muestreo con evidencia PNG. El administrativo lo observó y publicó. El portal solo entregó el archivo tras publicarlo. |
| CI/CD local | Se validó la sintaxis de ambos workflows y el Compose de producción. El smoke del workflow de CD comprobó HTTP, HTTPS, PostgreSQL, almacenamiento y ambas réplicas en el despliegue local. |
| Runner | Se construyó la imagen Ubuntu 24.04. La comprobación local devolvió Docker 29.9.3, Docker Compose 5.8.0 y GitHub Actions Runner 2.337.0. |

Rollup registró avisos por anotaciones de Zod durante la compilación, y el controlador PostgreSQL registró una advertencia de deprecación durante la integración. Las compilaciones y las pruebas terminaron correctamente.

## Archivos de la entrega

- `frontend-publico/` contiene el portal y su imagen de portada. `frontend-admin/` contiene los flujos administrativos y técnicos.
- `backend/` contiene la API, el esquema Prisma, la migración inicial, las reglas de dominio y las pruebas con PostgreSQL. `archivos/` contiene la carga, la autorización, la limpieza y sus pruebas.
- `compose.yaml`, `compose.production.yaml` e `infra/` contienen la configuración de los ocho servicios, Nginx, TLS y la imagen independiente del runner.
- `.github/workflows/` y `scripts/` contienen CI, CD, preparación local, demo y verificaciones. El [README](../README.md) enlaza el resto de documentos.

## Validación externa pendiente

GitHub Actions y los certificados de producción dependen del repositorio, el entorno protegido, el runner del propietario y el DNS del despliegue real. La preparación de estos elementos está en [Despliegue](DEPLOYMENT.md). Los ocho servicios verificados corresponden al entorno local.
