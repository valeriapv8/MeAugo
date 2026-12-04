# Arquitectura de MeAugo

La topología sigue el diagrama entregado en la página 4. El proxy Nginx termina TLS y dirige el mismo origen por ruta. `/` va al portal, `/admin/` al panel, `/api/` a Express y `/media` al microservicio. El balanceador Nginx distribuye solicitudes públicas entre dos contenedores que ejecutan la misma imagen. El frontend administrativo contiene una navegación distinta para cada rol. [PDF de requisitos](Analisis%20de%20agua%20%281%29.pdf) · [Captura de arquitectura](diagrama-requisitos.png)

```mermaid
flowchart LR
    U[Usuario] -->|HTTP y HTTPS| P[proxy · Nginx]
    P -->|Portal| B[balancer · Nginx]
    B --> A[frontend-publico-a]
    B --> C[frontend-publico-b]
    P -->|Panel| F[frontend-admin]
    P -->|API| E[backend · Express]
    P -->|Multimedia| M[archivos · Express]
    M -->|Autorización y metadatos| E
    E -->|Verificación interna de almacenamiento| M
    E --> D[(db · PostgreSQL 16)]
    D --- PD[(postgres_data)]
    M --- MD[(media_data)]
    P --- TLS[(ssl_certs)]
```

| Red Docker | Servicios |
| --- | --- |
| `frontend` | Proxy, balanceador y los tres contenedores React. Solo el proxy publica puertos. |
| `servicios` | Proxy, backend y servicio de archivos. |
| `datos` | Backend y PostgreSQL. |

Compose define ocho servicios de aplicación. El contenedor `meaugo-runner` tiene un ciclo de vida separado y accede al motor Docker únicamente si el propietario monta su socket. `postgres_data` y `media_data` son volúmenes del proyecto Compose y se materializan como `meaugo_postgres_data` y `meaugo_media_data`. El volumen TLS externo admite archivos locales o certificados emitidos para dominios reales.

## Responsabilidades

- Los frontends administran navegación y estado de servidor con React Router y TanStack Query. React Hook Form y Zod validan formularios. Leaflet muestra el mapa y selecciona coordenadas. Recharts muestra evolución de mediciones.
- La API versionada recibe las peticiones en Express y conecta los casos de uso con adaptadores. PostgreSQL conserva identidad, permisos, catálogos, asignaciones, mediciones, auditoría y metadatos de archivos.
- El microservicio escribe multimedia bajo identificadores UUID en `/app/uploads`. Consulta la API interna antes de aceptar una carga o entregar un archivo y transmite rangos de video cuando el cliente los solicita.
- Nginx usa Round Robin con dos réplicas con pesos iguales. El balanceador vuelve a resolver nombres con el DNS interno de Docker y reintenta otra réplica si falla una conexión. Las réplicas anuncian su identidad mediante `X-Served-By`. [Nginx upstream](https://nginx.org/en/docs/http/ngx_http_upstream_module.html#resolve)

## Backend hexagonal

Los controladores anteriores invocaban servicios que consultaban el cliente global de Prisma. Ahora los casos de uso de campo, sesión y multimedia reciben sus dependencias por contrato. Los CRUD de catálogo y las consultas de reportes agrupan las operaciones relacionadas en adaptadores de persistencia. `configuracion/composicion.ts` conecta ambos flujos con Express.

```mermaid
flowchart LR
    HTTP["Entrada HTTP · validación y sesión"] --> APP["Aplicación · campo, sesiones y archivos"]
    APP --> DOM["Dominio · reglas y errores"]
    APP --> PORT["Puertos · transacciones, sesiones y archivos"]
    PRISMA["Adaptador Prisma"] -. implementa .-> PORT
    MEDIA["Cliente multimedia"] -. implementa .-> PORT
    SEG["Adaptador JWT y bcrypt"] -. implementa .-> PORT
    PRISMA --> PG[("PostgreSQL")]
    MEDIA --> FILES["Servicio multimedia"]
```

1. `POST /api/v1/analisis` valida la sesión, la entrada y el rol en el adaptador HTTP.
2. `aplicacion/casos-uso/campo.ts` aplica las reglas de `dominio/reglas.ts`, verifica la asignación y solicita el registro en una transacción.
3. `adaptadores/salida/persistencia/campo.ts` implementa el puerto con Prisma, aplica el bloqueo de la salida y persiste el análisis junto con la auditoría.
4. El controlador devuelve el contrato REST. El portal puede consultar el análisis cuando el administrativo lo publica.

El flujo multimedia usa una consulta interna autenticada en cada sentido. Archivos solicita autorización antes de recibir la carga y registra sus metadatos. El backend confirma tamaño y existencia en el volumen multimedia antes de guardar esos metadatos. Las rutas internas quedan fuera de la configuración pública de Nginx.

## Muestreos y concurrencia

El registro de un muestreo, la edición de la salida y su eliminación adquieren el mismo bloqueo de fila en PostgreSQL antes de consultar asignaciones y muestreos. Las claves foráneas compuestas preservan la pertenencia del técnico y del cuerpo de agua a la salida. Los cambios de estado en revisión incluyen el estado previo en la condición de actualización. La consulta pública selecciona mediciones publicadas de cuerpos activos y omite datos de usuario y revisión.
