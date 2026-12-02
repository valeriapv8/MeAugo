# Demostración de MeAugo

## Preparación

Inicia la aplicación desde la raíz del repositorio. Para una instalación académica nueva, este comando crea la administración inicial, la cuenta técnica de demostración y datos de campo ilustrativos en PostgreSQL. Las contraseñas aleatorias se guardan en `.env.demo`, ignorado por Git.

```powershell
node scripts/preparar-local.mjs
docker compose up -d --build --wait
node scripts/cargar-demo-local.mjs
```

El seed incluye un lago de demostración, una salida asignada, tres análisis publicados y un artículo. Las mediciones corresponden al ejercicio académico. Usa los campos de `.env.demo` para acceder al panel. En una instalación ya configurada, puedes crear una cuenta técnica y datos desde la interfaz.

## Recorrido

1. Abre el panel como administrativo. En **Localidades**, registra un departamento, municipio y comunidad. En **Cuerpos de agua**, registra un río, selecciona las coordenadas en el mapa y adjunta una foto de prueba.
2. En **Usuarios**, crea un técnico. Programa una **Salida de campo** con fechas, asigna al técnico y selecciona el río. Consulta la salida con filtros.
3. Inicia sesión como técnico. En **Mis salidas**, abre la asignación, elige el río y registra 5 NTU, ancho 5 m, profundidad 1,5 m y velocidad 0,8 m/s. Comprueba área 7,5 m² y caudal 6 m³/s. Añade una evidencia y guarda.
4. Desde el portal, abre la ficha del río y comprueba la ausencia del análisis pendiente. Entra al panel como administrativo, observa el análisis y después publícalo. Comprueba que sus mediciones y evidencia aparecen en el portal.
5. Registra un artículo relacionado y revisa el historial, las gráficas, el mapa y el reporte por comunidad. Comprueba que la salida con muestreo tiene restringida su edición y eliminación.
6. Ejecuta la prueba de infraestructura con los ocho servicios activos. La verificación opcional de réplica detiene A, comprueba continuidad con B y recrea A.

```powershell
node scripts/verificar-infra.mjs --replica
node --env-file=.env.demo scripts/verificar-infra.mjs --persistencia
```

La verificación de persistencia crea registros identificados como verificación local y reinicia PostgreSQL y el servicio de archivos. Usa una instancia de desarrollo.
