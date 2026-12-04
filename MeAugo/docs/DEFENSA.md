# Guía de defensa de MeAugo

## Arquitectura y datos

| Pregunta | Respuesta |
| --- | --- |
| ¿Qué resuelve MeAugo? | Organiza visitas, registra mediciones con su técnico y ubicación, y publica los resultados revisados. El catálogo de Bolivia también muestra observaciones de publicaciones identificadas. |
| ¿Qué es la arquitectura hexagonal? | Las reglas de calidad y los casos de uso están en el centro. Express convierte solicitudes en operaciones. Prisma y el cliente multimedia resuelven el acceso a recursos externos. |
| ¿Qué son un puerto y un adaptador? | `RepositorioCampo` define qué operaciones de persistencia necesitan los casos de uso. `campoPrisma` implementa ese contrato con PostgreSQL. Las pruebas pueden entregar una implementación en memoria. |
| ¿Qué es un caso de uso? | `registrarAnalisis` en `aplicacion/casos-uso/campo.ts` valida el rol, calcula caudal y turbidez, comprueba la asignación y guarda el análisis junto con la auditoría. |
| ¿Dónde se conectan las dependencias? | `configuracion/composicion.ts` conecta los casos de uso con los adaptadores de Prisma, JWT, bcrypt y multimedia. |
| ¿Por qué TypeScript y PostgreSQL? | TypeScript comprueba que los datos cumplan los contratos en compilación. PostgreSQL conserva relaciones, restricciones y transacciones. Las claves compuestas aseguran que el muestreo pertenezca a la salida asignada. |
| ¿Por qué un microservicio multimedia? | El contenedor `meaugo-files` valida firmas, almacena imágenes y videos, y sirve los archivos permitidos. El backend conserva metadatos y autoriza su acceso. |

## Infraestructura

| Pregunta | Respuesta |
| --- | --- |
| ¿Qué son imagen, contenedor y Compose? | Una imagen empaqueta el proceso y sus dependencias. Un contenedor ejecuta la imagen. Compose define qué contenedores, redes, volúmenes y comprobaciones necesita MeAugo. |
| ¿Qué guardan las redes y los volúmenes? | Las redes delimitan la comunicación entre servicios. Los volúmenes conservan PostgreSQL, multimedia y TLS cuando se recrean los contenedores. |
| ¿Qué hace Nginx en MeAugo? | Como proxy recibe HTTP y HTTPS en un origen y elige el servicio según la ruta. Como balanceador reparte las visitas del portal entre dos réplicas. |
| ¿Qué es Round Robin? | Nginx reparte solicitudes entre las réplicas activas. La cabecera `X-Served-By` identifica la respuesta y permite demostrar el reparto y la continuidad tras la caída de una réplica. |
| ¿Por qué existen dos frontends públicos? | Ambas réplicas usan la misma imagen. Una sigue atendiendo solicitudes mientras la otra está detenida o se recrea. |
| ¿Qué es HTTPS y cómo se configura? | TLS cifra la comunicación. Nginx usa el certificado y su clave privada en el puerto 443. El Compose de producción redirige el puerto 80 a HTTPS. |
| ¿Qué hace OpenSSL? | El generador de MeAugo crea una CA local y firma el certificado del servidor para el nombre `localhost`. Windows puede confiar en el certificado público de esa CA. |
| ¿Qué son la CA y la clave privada? | La CA firma certificados. El certificado del servidor acredita los dominios y contiene la clave pública. La clave privada del servidor se usa en la negociación TLS y la de la CA se mantiene fuera de Nginx. |
| ¿Cómo funciona `localhost`? | Es el nombre estándar del equipo local. Nginx envía `/admin/` al panel, `/api/` al backend, `/media` a archivos y el resto al balanceador público. |

## Calidad y entrega

| Pregunta | Respuesta |
| --- | --- |
| ¿Qué prueba cada nivel? | Vitest comprueba las reglas y los casos de uso con dependencias en memoria. Supertest comprueba la API con PostgreSQL temporal. Playwright recorre el sistema desde Chromium con un Compose aislado. |
| ¿Qué es GitHub Actions y qué hace un runner? | Los workflows definen trabajos para eventos del repositorio. GitHub proporciona Ubuntu para CI. El runner Ubuntu de MeAugo ejecuta el despliegue autorizado mediante Docker Compose. |
| ¿Qué ocurre si una prueba falla? | La compilación de imágenes y el recorrido E2E dependen del trabajo de pruebas. CD consulta el resultado de CI para el SHA exacto de `main`. Si falla o está pendiente, no inicia el trabajo del runner. |
| ¿Cómo se calcula el caudal? | Área = ancho × profundidad media. Caudal = área × velocidad media. Con 5 m, 1,5 m y 0,8 m/s se obtienen 7,5 m² y 6 m³/s. |
| ¿Cómo se clasifica la turbidez? | Los intervalos son [0, 1), [1, 5), [5, 10), [10, 50] y (50, +∞) NTU. La categoría informa sobre la turbidez. La potabilidad requiere otros análisis. |

## Demostración

1. Abre el catálogo, muestra una ficha real y explica sus gráficas, observaciones históricas y advertencia de potabilidad.
2. Muestra al docente el formulario técnico y el caso de prueba con resultado de 6 m³/s. Ejecuta el recorrido con los datos temporales de E2E si necesitas crear una salida y publicar.
3. Ejecuta la comprobación con `--replica` para ver ambas cabeceras, el tráfico hacia B cuando A está detenida y la recuperación de A.
4. Con el repositorio configurado, muestra un CI aprobado asociado al SHA de `main` y ejecuta CD manualmente. Comprueba el entorno, el runner y el resultado de humo.
5. Para la demostración de fallo, usa una rama de prueba y cambia temporalmente una expectativa de caudal. Observa el fallo de Vitest y el trabajo de compilación omitido. Corrige la expectativa en la misma rama y comprueba que CI vuelve a aprobar. Conserva `main` con las pruebas correctas.

[Pruebas](TESTING.md) · [Configuración del runner](DEPLOYMENT.md#ci-y-runner-ubuntu)
