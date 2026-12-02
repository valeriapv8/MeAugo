# Trazabilidad de requisitos

La fuente funcional es el PDF **Control de calidad de agua** de cuatro páginas. La captura confirma visualmente la topología de su página 4. El prompt maestro complementa el PDF con reglas de acceso, límites de turbidez, stack, operación y criterios de verificación. Los ZIP de NEXO Digital NUR se revisaron como referencias de estructura. [PDF](Analisis%20de%20agua%20%281%29.pdf) · [Diagrama](diagrama-requisitos.png)

| ID | Fuente | Requisito | Implementación | Comprobación |
| --- | --- | --- | --- | --- |
| R01 | PDF p. 1; prompt §§ 3, 21 | Backend tipado, arquitectura MVC y contrato REST versionado | `backend/src`, `/api/v1/openapi.json`, Swagger UI | TypeScript, build e integración API |
| R02 | PDF pp. 1, 4; prompt §§ 4, 22–24 | Microservicio de archivos y topología exacta de ocho servicios | `compose.yaml`, `infra/nginx`, cuatro Dockerfiles de aplicación | Compose, estado de ocho contenedores y puertos publicados |
| R03 | PDF p. 4; prompt §§ 4, 24, 27 | Dos réplicas públicas, Nginx Round Robin y balanceador separado | `frontend-publico/Dockerfile`, `balancer.conf`, cabeceras por réplica | Cabeceras A/B, imagen igual y prueba con A detenida |
| R04 | PDF p. 1; prompt §§ 4–5, 23–24 | Dominios, SSL y rutas relativas | `proxy.conf.template`, `preparar-local.mjs`, override de producción | Redirección 308 y TLS validado en los cuatro dominios |
| R05 | PDF pp. 1, 4; prompt §§ 3, 16, 23, 27 | Base relacional y persistencia de datos y archivos | Prisma, migración SQL, volúmenes `postgres_data` y `media_data` | Migración, recuperación del muestreo y bytes tras reinicio |
| R06 | PDF p. 1; prompt § 6 | Dos roles, consulta, filtros, alta, edición y baja de usuarios | `auth.ts`, `catalogos.service.ts`, pantalla Usuarios | Pruebas de permisos, sesión, baja e historial |
| R07 | Prompt § 7 | JWT expirable, bcrypt, cookies seguras, CSRF, rate limiting, Helmet, CORS y primer administrador | `auth.ts`, `app.ts`, `bootstrap.ts` | Integración, cookies por HTTPS y revisión de controles |
| R08 | PDF pp. 1–2; prompt § 8 | Registro y edición de la jerarquía geográfica y filtros dependientes | Servicios de catálogos, SQL, gestor de localidades | Alta de jerarquía, rechazo de duplicados y filtros |
| R09 | PDF pp. 1–2; prompt § 9 | Río, arroyo, lago y humedal con mapa, ubicación, estado y galería | Catálogo API, editor cartográfico, portal | Alta de cuerpo, validación de coordenadas y ficha pública |
| R10 | PDF pp. 1–2; prompt § 10 | Salidas con fechas, técnicos y cuerpos múltiples, filtros y restricción tras un muestreo | `muestreos.service.ts`, relaciones y bloqueo transaccional, pantallas Salidas | Integración, filtro combinado y conflicto bajo concurrencia |
| R11 | PDF p. 2; prompt §§ 6, 11, 19 | Técnico limitado a sus salidas y muestreos con historial de revisión | Endpoints Salidas/Análisis y navegación técnica | Pruebas de aislamiento, restricción de publicación y flujo de campo |
| R12 | PDF pp. 2–3; prompt § 12 | Turbidez en NTU con intervalos definidos y advertencia de potabilidad | `domain.ts`, mediciones API e indicadores visuales | Fronteras 0, 1, 5, 10 y 50 NTU, valores inválidos y ficha |
| R13 | PDF pp. 2–3; prompt § 13 | Área y caudal calculados con medidas originales | Backend de dominio y vista previa técnica | Caso 5 × 1,5 × 0,8 que da 7,5 m² y 6 m³/s |
| R14 | PDF p. 3; prompt § 14 | Investigación y captura opcional de pH, OD y temperatura | Modelo, formulario técnico y [referencias](DATABASE.md#mediciones-y-fuentes) | Validación de pH, captura opcional y documentación |
| R15 | PDF pp. 1–2; prompt §§ 11, 17–18 | Revisar, observar y publicar análisis con responsable y fecha | Servicio de muestreos, panel de revisión y API pública | Transiciones y exclusión pública de pendientes y observados |
| R16 | PDF pp. 1–2; prompt §§ 11, 15 | Multimedia válida y entrega según autorización y publicación | Multer, detector de firmas, servicio interno de acceso, limpieza | Unidad, descarga privada/pública, rango y persistencia |
| R17 | PDF p. 1; prompt §§ 17–18 | Artículos vinculables y reportes por comunidad | Servicio de publicaciones, panel y portal | Borrador privado, artículo publicado y reporte de comunidad |
| R18 | PDF p. 2; prompt §§ 17, 20 | Portal abierto con catálogo, mapa, ficha, galería, historial y gráficas | `frontend-publico` | Navegación, fichas con datos publicados y pruebas de viewport |
| R19 | PDF pp. 1–2; prompt §§ 18–20 | Administración y trabajo de campo con diseño adaptable | `frontend-admin` | Flujos por rol, permisos, formularios y accesibilidad básica |
| R20 | PDF p. 1; prompt § 25 | CI alojada y CD manual desde main en runner Ubuntu | Workflows y `infra/runner` | Construcción local y revisión de workflow. La ejecución remota requiere configuración del propietario. |
| R21 | PDF p. 1; prompt §§ 26–27 | Pruebas unitarias, integración aislada y diagnóstico reproducible | Vitest, Supertest y `scripts/` | [Comandos y evidencia](TESTING.md) |
| R22 | Prompt §§ 28–30 | Documentación, demo e informe de cierre | README y documentos `docs/` | Revisión de entregables y resultados en [Pruebas](TESTING.md) |
