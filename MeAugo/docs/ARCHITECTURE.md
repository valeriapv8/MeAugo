# Arquitectura de MeAugo

La topología sigue el diagrama entregado en la página 4. El proxy Nginx termina TLS y dirige el tráfico por dominio y ruta. El balanceador Nginx distribuye solicitudes públicas entre dos contenedores que ejecutan la misma imagen. El frontend administrativo contiene una navegación distinta para cada rol. [PDF de requisitos](Analisis%20de%20agua%20%281%29.pdf) · [Captura de arquitectura](diagrama-requisitos.png)

```mermaid
flowchart LR
    U[Usuario] -->|HTTP y HTTPS| P[proxy · Nginx]
    P -->|Portal| B[balancer · Nginx]
    B --> A[frontend-publico-a]
    B --> C[frontend-publico-b]
    P -->|Panel| F[frontend-admin]
    P -->|API| E[backend · Express]
    P -->|Multimedia| M[archivos · Express]
    M -->|Verificación interna autenticada| E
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
- La API versionada compone Express, controladores HTTP, servicios de aplicación y repositorios Prisma. PostgreSQL conserva identidad, permisos, catálogos, asignaciones, mediciones, auditoría y metadatos de archivos.
- El microservicio escribe multimedia bajo identificadores UUID en `/app/uploads`. Consulta la API interna antes de aceptar una carga o entregar un archivo y transmite rangos de video cuando el cliente los solicita.
- Nginx usa Round Robin con dos réplicas con pesos iguales. El balanceador vuelve a resolver nombres con el DNS interno de Docker y reintenta otra réplica si falla una conexión. Las réplicas anuncian su identidad mediante `X-Served-By`. [Nginx upstream](https://nginx.org/en/docs/http/ngx_http_upstream_module.html#resolve)

## Muestreos y concurrencia

El registro de un muestreo, la edición de la salida y su eliminación adquieren el mismo bloqueo de fila en PostgreSQL antes de consultar asignaciones y muestreos. Las claves foráneas compuestas preservan la pertenencia del técnico y del cuerpo de agua a la salida. Los cambios de estado en revisión incluyen el estado previo en la condición de actualización. La consulta pública selecciona mediciones publicadas de cuerpos activos y omite datos de usuario y revisión.
