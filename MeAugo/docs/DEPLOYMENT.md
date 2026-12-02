# Despliegue

## Windows y Docker Desktop

Instala Node.js 22 LTS desde su distribución oficial, Git for Windows y Docker Desktop. Activa la virtualización y el backend WSL 2 según la guía de Docker Desktop. Ejecuta Docker Desktop en modo contenedores Linux y verifica que `docker version` muestre cliente y servidor. [Node.js](https://nodejs.org/en/download) · [Docker Desktop en Windows](https://docs.docker.com/desktop/setup/install/windows-install/)

Ejecuta estos comandos desde la raíz de MeAugo.

```powershell
node scripts/preparar-local.mjs
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```

El script genera `.env` con valores aleatorios, el par TLS local bajo `ssl/` y el volumen externo de certificados. Git ignora los archivos con credenciales y claves. Los puertos 80 y 443 se vinculan a `127.0.0.1` por defecto. El proyecto usa tres redes y los volúmenes de datos `meaugo_postgres_data` y `meaugo_media_data`.

Abre `C:\Windows\System32\drivers\etc\hosts` con un editor como administrador e incorpora los cuatro nombres locales.

```text
127.0.0.1 meaugo.test admin.meaugo.test api.meaugo.test media.meaugo.test
```

Instala el certificado en tu almacén de confianza de Windows y comprueba la resolución del sistema con estos comandos.

```powershell
certutil.exe -user -addstore Root ssl\fullchain.pem
node scripts/verificar-infra.mjs --usar-dns
```

La prueba predeterminada de infraestructura realiza la conexión a `127.0.0.1` y verifica el nombre TLS de cada dominio. Sirve también antes de configurar `hosts`.

## Administrador inicial

La cuenta inicial se crea con variables de un proceso temporal. Si ya existe una cuenta administrativa, el comando informa que el alta inicial ya se realizó.

```powershell
$env:ADMIN_EMAIL = Read-Host 'Correo administrativo'
$env:ADMIN_NOMBRE = Read-Host 'Nombre administrativo'
$secreto = Read-Host 'Contraseña de al menos 12 caracteres' -AsSecureString
$puntero = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secreto)
try {
    $env:ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($puntero)
    docker compose exec -T -e ADMIN_EMAIL -e ADMIN_NOMBRE -e ADMIN_PASSWORD backend npm run bootstrap -w backend
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($puntero)
    Remove-Item Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:ADMIN_EMAIL -ErrorAction SilentlyContinue
    Remove-Item Env:ADMIN_NOMBRE -ErrorAction SilentlyContinue
}
```

Para ejecutar los procesos Node directamente durante desarrollo, proporciona `DATABASE_URL`, tres secretos distintos de al menos 32 caracteres, `ALLOWED_ORIGINS`, `COOKIE_SECURE=false` y `TRUST_PROXY=false` en el entorno del API. Ejecuta `npm run dev -w backend`. Los servidores Vite usan los puertos 5173 y 5174 y reenvían al backend en 3000 y archivos en 3001. En modo desarrollo, incluye ambos orígenes Vite en `ALLOWED_ORIGINS`. El servicio multimedia compilado se inicia con `BACKEND_URL=http://127.0.0.1:3000`, `UPLOAD_DIR` y el mismo secreto interno.

## Dominios reales y Let's Encrypt

Configura DNS para los cuatro nombres reales hacia el host. Crea un certificado con los cuatro SAN mediante Certbot y una validación DNS-01 o HTTP-01 aplicable. Configura la renovación y la recarga de Nginx. [Let's Encrypt, tipos de desafío](https://letsencrypt.org/docs/challenge-types/) · [Certbot, renovación](https://eff-certbot.readthedocs.io/en/stable/using.html#renewing-certificates)

Copia `.env.production.example` a `.env.production` y coloca los dominios, nombres de volumen y secretos de ese entorno. Desde el host Linux, con los permisos para leer el certificado, prepara el volumen. Sustituye los valores de ejemplo por los del entorno.

```bash
volume=meaugo_ssl_produccion
directorio=/etc/letsencrypt/live/tu-dominio
docker volume create "$volume"
tar -chf - -C "$directorio" fullchain.pem privkey.pem |
  docker run --rm -i --network none -v "$volume:/certs" nginx:1.28-alpine sh -ec \
  'umask 077; mkdir -p /certs/.nuevo; tar -xf - -C /certs/.nuevo; chmod 0644 /certs/.nuevo/fullchain.pem; chmod 0600 /certs/.nuevo/privkey.pem; mv /certs/.nuevo/fullchain.pem /certs/fullchain.pem; mv /certs/.nuevo/privkey.pem /certs/privkey.pem; rmdir /certs/.nuevo'
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml config --quiet
docker compose --env-file .env.production -f compose.yaml -f compose.production.yaml up -d --build --wait
```

Al renovar, vuelve a instalar el par TLS en el volumen y ejecuta `docker compose exec -T proxy nginx -s reload` con la misma configuración de entorno. Usa un host o un motor separado para producción y desarrollo.

## CI y runner Ubuntu

Coloca MeAugo en la raíz de un repositorio privado de GitHub. CI se ejecuta con push y pull request sobre Ubuntu hospedado por GitHub. Configura el entorno de GitHub Actions `meaugo` con revisores y restricciones de rama. Añade los secretos `POSTGRES_PASSWORD`, `JWT_SECRET`, `CSRF_SECRET` y `FILES_INTERNAL_SECRET` con los valores del despliegue. Puedes definir `MEAUGO_COMPOSE_FILE`, los cuatro hosts, `MEAUGO_SSL_VOLUME` y `MEAUGO_MODO_TLS` en las variables del entorno para un despliegue con dominios reales. [Configuración de entornos de GitHub Actions](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

En el host con Docker Desktop Linux, construye el runner y su volumen independiente. Obtén un token de registro temporal desde **Settings → Actions → Runners → New self-hosted runner** en el repositorio privado. La imagen Ubuntu 24.04 verifica el SHA-256 del binario publicado por GitHub. [Runner de GitHub](https://github.com/actions/runner/releases/tag/v2.337.0)

```powershell
docker build -t meaugo/runner:local infra/runner
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock meaugo/runner:local verificar
docker volume create meaugo_runner
$env:RUNNER_URL = 'https://github.com/propietario/repositorio'
$secreto = Read-Host 'Token temporal del runner' -AsSecureString
$puntero = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secreto)
try {
    [Runtime.InteropServices.Marshal]::PtrToStringBSTR($puntero) |
        docker run --rm -i -e RUNNER_URL -v meaugo_runner:/runner meaugo/runner:local registrar
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($puntero)
}
docker run -d --init --restart unless-stopped --name meaugo-runner `
    -v meaugo_runner:/runner -v /var/run/docker.sock:/var/run/docker.sock meaugo/runner:local
```

El acceso al socket otorga control privilegiado del motor Docker. Usa el runner en un repositorio privado, reserva su uso para CD y ejecuta el workflow manual desde `main`. El propietario controla el registro, las aprobaciones y la baja del runner. [Acceso al motor Docker](https://docs.docker.com/engine/install/linux-postinstall/#manage-docker-as-a-non-root-user) · [Seguridad de runners de GitHub](https://docs.github.com/en/actions/reference/security/secure-use#hardening-for-self-hosted-runners)

## Diagnóstico y migraciones

```powershell
docker compose ps --all
docker compose logs --tail 60 proxy balancer backend archivos db
docker compose exec -T proxy nginx -t
docker compose exec -T balancer nginx -t
docker compose exec -T backend npm run migrate -w backend
node scripts/verificar-infra.mjs
```

## Respaldo y restauración

Haz el respaldo durante una ventana de mantenimiento. Detén temporalmente el proxy mientras se capturan ambos volúmenes para que el dump y el tar representen el mismo estado. Guarda los archivos en almacenamiento protegido y verifica los checksums. Los comandos siguientes usan los nombres de base y usuario predeterminados.

```powershell
New-Item -ItemType Directory -Path backups -Force
docker compose stop proxy
try {
    docker compose exec -T db pg_dump -U meaugo -d meaugo -Fc -f /tmp/meaugo.dump
    if ($LASTEXITCODE) { throw 'Error al generar el dump' }
    docker compose cp db:/tmp/meaugo.dump backups/meaugo.dump
    if ($LASTEXITCODE) { throw 'Error al copiar el dump' }
    docker compose exec -T archivos tar -cf /tmp/media.tar -C /app/uploads .
    if ($LASTEXITCODE) { throw 'Error al generar el respaldo de archivos' }
    docker compose cp archivos:/tmp/media.tar backups/media.tar
    if ($LASTEXITCODE) { throw 'Error al copiar el respaldo de archivos' }
} finally {
    docker compose start proxy
}
Get-FileHash backups/meaugo.dump,backups/media.tar
```

Restaura primero en un host de pruebas con instalación nueva. Verifica el checksum, inicia `db`, espera su estado saludable y copia el dump. Ejecuta `pg_restore` sobre una base vacía antes de iniciar el backend. Usa un volumen multimedia vacío y conserva la propiedad del usuario Node. Comprueba salud y acceso a un muestreo publicado con archivo antes de habilitar el acceso.

```powershell
docker compose up -d --wait db
docker compose cp backups/meaugo.dump db:/tmp/meaugo.dump
docker compose exec -T db pg_restore -U meaugo -d meaugo --exit-on-error /tmp/meaugo.dump
docker compose run --rm --no-deps --user root archivos mkdir -p /app/uploads
$copia = (Resolve-Path -LiteralPath backups/media.tar).Path
docker run --rm --network none -v meaugo_media_data:/destino -v "${copia}:/respaldo.tar:ro" nginx:1.28-alpine sh -ec 'tar -xf /respaldo.tar -C /destino && chown -R 1000:1000 /destino'
docker compose up -d --wait
node scripts/verificar-infra.mjs
```
