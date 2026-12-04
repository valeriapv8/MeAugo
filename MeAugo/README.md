# MeAugo

MeAugo gestiona el monitoreo de ríos, arroyos, lagos y humedales. El equipo técnico registra muestreos y evidencia de campo. El equipo administrativo organiza las salidas, revisa y publica resultados. El portal público ofrece el catálogo, un mapa y el historial de mediciones publicadas.

## Inicio local en Windows

1. Instala Node.js 22 LTS, Git for Windows y Docker Desktop con el motor Linux. Abre PowerShell en este directorio.
2. Prepara los secretos locales y el certificado. Una instalación nueva genera una CA local y un certificado con OpenSSL en un contenedor temporal. El script conserva los certificados existentes.

   ```powershell
   node scripts/preparar-local.mjs
   docker compose config --quiet
   docker compose up -d --build --wait
   ```

3. Abre el portal o el panel en `localhost`. Para usar HTTPS con confianza en el navegador, consulta la [guía de despliegue](docs/DEPLOYMENT.md).
4. Crea el [administrador inicial](docs/DEPLOYMENT.md#administrador-inicial) y carga el [catálogo de cuerpos de agua de Bolivia](docs/DATABASE.md#catálogo-inicial-de-bolivia).

| Servicio | URL local |
| --- | --- |
| Portal público | http://localhost/ |
| Panel por roles | http://localhost/admin/ |
| Swagger UI | http://localhost/api/v1/documentacion/ |
| Salud multimedia | http://localhost/media/salud |

El portal y el panel usan rutas del mismo origen para API y multimedia. PostgreSQL, los servicios Node y el balanceador se comunican por las redes de Docker.

## Verificación local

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
npm run test:e2e
node scripts/verificar-infra.mjs
```

La [guía de pruebas](docs/TESTING.md) incluye los modos de alta disponibilidad, persistencia y navegador, y documenta sus resultados.

## Documentación

- [Arquitectura y diagrama de la página 4](docs/ARCHITECTURE.md)
- [Matriz de trazabilidad y fuentes entregadas](docs/REQUIREMENTS.md)
- [Contrato de la API y multimedia](docs/API.md)
- [Modelo relacional, migraciones y mediciones](docs/DATABASE.md)
- [Configuración de Docker, dominios, respaldo y runner](docs/DEPLOYMENT.md)
- [Pruebas y procedimientos de verificación](docs/TESTING.md)
- [Seguridad y permisos](docs/SECURITY.md)
- [Guion de demostración](docs/DEMO.md)
- [Preguntas y demostración para la defensa](docs/DEFENSA.md)

Fotografía de portada de P. Hughes, servida con la versión de 1280 píxeles publicada en Wikimedia Commons. [Archivo original](https://commons.wikimedia.org/wiki/File:Bolivia_-_View_of_Copacabana_and_Lake_Titicaca.jpg) · [Licencia CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
