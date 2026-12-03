# API y multimedia

OpenAPI 3.1 se genera a partir de las rutas y esquemas Zod del backend. La especificación está en `/api/v1/openapi.json` y Swagger UI en `/api/v1/documentacion/`. El dominio API local es `https://api.meaugo.test`. Para operar con la sesión del panel en Swagger, abre la documentación desde `https://admin.meaugo.test/api/v1/documentacion/`.

## Convenciones

- Los listados devuelven `datos`, `total`, `pagina` y `limite`. La página inicial es 1 y el límite predeterminado es 12. El máximo por solicitud es 100.
- Las fechas civiles se envían como `YYYY-MM-DD`. Los identificadores son UUID.
- Los errores devuelven `error.codigo`, `error.mensaje` y, para validaciones de campos, `error.campos` con el nombre del campo y un mensaje.
- La API distingue 400 para datos inválidos, 401 para sesión requerida, 403 para permisos o CSRF, 404 para recurso no disponible, 409 para conflictos y 429 para exceso de solicitudes.

## Autenticación

| Método y ruta bajo `/api/v1` | Uso |
| --- | --- |
| `POST /autenticacion/login` | Envía `email` y `clave`. Devuelve el perfil y `csrfToken` y establece la cookie de sesión. |
| `GET /autenticacion/sesion` | Recupera el perfil actual y el token CSRF. |
| `POST /autenticacion/logout` | Revoca la sesión y elimina la cookie. |

Las operaciones con escritura envían un origen permitido y `X-CSRF-Token` con el valor de la sesión. El inicio de sesión valida el origen y aplica su propio límite de intentos.

## Recursos

| Ruta bajo `/api/v1` | Operaciones | Acceso |
| --- | --- | --- |
| `/salud` | GET | Público. Verifica conexión a PostgreSQL. |
| `/usuarios`, `/usuarios/:id` | GET, POST, PATCH | Administrativo. `activo: false` realiza la baja. |
| `/departamentos`, `/municipios`, `/comunidades` | GET, POST y PATCH con ID | Administrativo. Filtros de jerarquía según el recurso. |
| `/cuerpos-agua`, `/cuerpos-agua/:id` | GET, POST, PATCH | Administrativo. Galería por lista de UUID autorizados. |
| `/salidas`, `/salidas/:id` | GET, POST, PATCH, DELETE | Lectura de asignaciones para técnicos y de todas para administrativos. Escritura administrativa. Los filtros son `departamentoId`, `cuerpoId` y `tecnicoId`. |
| `/analisis`, `/analisis/:id` | GET y POST | El técnico crea y consulta sus registros. El administrativo consulta todos. |
| `/analisis/:id/revision` | PATCH | Administrativo. Admite `OBSERVADO` con comentario o `PUBLICADO` con comentario opcional. |
| `/articulos`, `/articulos/:id` | GET, POST, PATCH, DELETE | Administrativo. `publicar` controla la visibilidad pública. |
| `/indicadores`, `/reportes/comunidades` | GET | Administrativo. Indicadores reales y agregados por comunidad. |
| `/publico/resumen` | GET | Público. Cuerpos activos, comunidades registradas, muestreos publicados y análisis documentales de cuerpos activos. |
| `/publico/departamentos`, `/publico/municipios`, `/publico/comunidades` | GET | Público. Opciones geográficas de filtrado. |
| `/publico/cuerpos-agua`, `/publico/cuerpos-agua/:id` | GET | Público. Cuerpos activos, último muestreo publicado y `analisisDocumentales` con periodo, resultados y observaciones fechadas. |
| `/publico/cuerpos-agua/:id/analisis` | GET | Público. Historial publicado, paginado y cronológico. |
| `/publico/articulos`, `/publico/articulos/:id` | GET | Público. Artículos publicados de difusión general o de cuerpos activos. |

Las observaciones de `analisisDocumentales[].registros` incluyen `fecha` con la precisión de la publicación (`YYYY`, `YYYY-MM` o `YYYY-MM-DD`), `sitio`, `tipo`, `detalle` y `mediciones`. Cada medición incluye `parametro`, `unidad` y `valor`. Para los rangos, `valor` es el mínimo y `maximo` es el límite superior publicado.

## Archivos

En el origen del panel, `POST /media?destino=GALERIA` o `POST /media?destino=MUESTREO` recibe un campo multipart `archivo`. Devuelve HTTP 201 y el identificador, tipo MIME y tamaño. Los formularios referencian el identificador al guardar. Las operaciones galería y muestreo requieren el rol correspondiente.

`GET /media/:id` verifica autorización en cada solicitud. Admite `Range` y devuelve 206 cuando corresponde. El origen multimedia ofrece `GET /salud`. Un archivo vinculado a un cuerpo activo o a un muestreo publicado de un cuerpo activo se puede consultar desde el portal. Las evidencias pendientes y observadas requieren una sesión autorizada.

Antes de registrar metadatos, el backend verifica existencia y tamaño con `HEAD /internal/almacenamiento/:id` en el microservicio. La petición usa el secreto interno y la red `servicios`. Nginx expone las rutas de API y multimedia públicas de este documento.
