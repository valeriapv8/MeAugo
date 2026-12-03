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

El script genera `.env` si falta. En una instalación nueva, el contenedor temporal `alpine/openssl:3.5.8` ejecuta `infra/ssl/generar-certs.sh`. Genera la CA y el certificado del servidor en `ssl/`, verifica los cuatro SAN y copia el par del servidor a `meaugo_ssl`. El proxy accede solo a ese par. Un volumen con otro certificado se conserva para que cualquier rotación se haga por separado. Los puertos 80 y 443 se vinculan a `127.0.0.1` y los datos persisten en `meaugo_postgres_data` y `meaugo_media_data`.

Abre `C:\Windows\System32\drivers\etc\hosts` con un editor como administrador e incorpora los cuatro nombres locales.

```text
127.0.0.1 meaugo.test admin.meaugo.test api.meaugo.test media.meaugo.test
```

Tras una instalación nueva, importa el certificado público de la CA en el almacén del usuario de Windows y comprueba la resolución de los dominios.

```powershell
certutil.exe -user -addstore Root ssl\ca\ca.crt
node scripts/verificar-infra.mjs --usar-dns
```

La instalación local existente conserva su certificado autofirmado vigente. Si ya está instalado en el almacén de Windows, puede seguir usándose. `verificar-infra.mjs` toma la CA pública si existe y usa el certificado anterior como referencia de confianza en instalaciones existentes.

Para inspeccionar el certificado con Git for Windows, ejecuta los siguientes comandos desde MeAugo.

```powershell
$openssl = 'C:\Program Files\Git\usr\bin\openssl.exe'
& $openssl x509 -in ssl/fullchain.pem -noout -subject -issuer -dates -ext subjectAltName
$ca = if (Test-Path ssl/ca/ca.crt) { 'ssl/ca/ca.crt' } else { 'ssl/fullchain.pem' }
foreach ($dominio in @('meaugo.test', 'admin.meaugo.test', 'api.meaugo.test', 'media.meaugo.test')) {
    & $openssl verify -verify_hostname $dominio -CAfile $ca ssl/fullchain.pem
}
$clavePublica = & $openssl pkey -in ssl/privkey.pem -pubout
$certPublica = & $openssl x509 -in ssl/fullchain.pem -pubkey -noout
if (($clavePublica -join ' ') -cne ($certPublica -join ' ')) { throw 'El certificado y la clave no corresponden.' }
```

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

Para ejecutar los procesos Node directamente durante desarrollo, proporciona `DATABASE_URL`, tres secretos distintos de al menos 32 caracteres, `ALLOWED_ORIGINS`, `FILES_URL=http://127.0.0.1:3001`, `COOKIE_SECURE=false` y `TRUST_PROXY=false` en el entorno del API. Ejecuta `npm run dev -w backend`. Los servidores Vite usan los puertos 5173 y 5174 y reenvían al backend en 3000 y archivos en 3001. En modo desarrollo, incluye ambos orígenes Vite en `ALLOWED_ORIGINS`. El servicio multimedia compilado se inicia con `BACKEND_URL=http://127.0.0.1:3000`, `UPLOAD_DIR` y el mismo secreto interno.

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

El remoto configurado es `valeriapv8/MeAugo`. GitHub descubre los workflows desde `.github/workflows` en la raíz Git del repositorio. Cada trabajo ejecuta los comandos del proyecto en `MeAugo/`. CI ejecuta pruebas y cobertura en Ubuntu hospedado por GitHub. Solo después construye las imágenes y ejecuta Playwright con su Compose temporal.

Para publicar los cambios aprobados en `main`, ejecuta desde `MeAugo/`.

```powershell
git -C .. status --short
git -C .. add -A -- .github MeAugo
git -C .. diff --cached --stat
git -C .. commit -m "Finaliza arquitectura, pruebas y despliegue de MeAugo"
git -C .. push origin main
```

1. Confirma que el repositorio es privado antes de subir el commit. La imagen y el volumen locales del runner ya están preparados. Para otro equipo, construye la imagen con `docker build -t meaugo/runner:local infra/runner` y prepara el volumen con `docker volume create meaugo_runner`.
2. En **Settings → Environments**, configura `meaugo` y restringe el despliegue a `main`. Añade `POSTGRES_PASSWORD`, `JWT_SECRET`, `CSRF_SECRET` y `FILES_INTERNAL_SECRET` como secretos con los valores ya usados por el entorno local. Si se usa un certificado firmado por la CA de MeAugo, define `MEAUGO_CA_PEM` con el contenido de `ssl/ca/ca.crt`, que es público.
3. En **Settings → Actions → Runners → New self-hosted runner**, selecciona **Linux x64** y copia el token temporal. La imagen Ubuntu 24.04 comprueba el SHA-256 del binario de GitHub. [Entornos de GitHub Actions](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) · [Runner 2.337.0](https://github.com/actions/runner/releases/tag/v2.337.0)

```powershell
$env:RUNNER_URL = 'https://github.com/valeriapv8/MeAugo'
$secreto = Read-Host 'Token temporal del runner' -AsSecureString
$puntero = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secreto)
try {
    [Runtime.InteropServices.Marshal]::PtrToStringBSTR($puntero) |
        docker run --rm -i -e RUNNER_URL -v meaugo_runner:/runner meaugo/runner:local registrar
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($puntero)
    Remove-Item Env:RUNNER_URL -ErrorAction SilentlyContinue
}
docker run -d --init --restart unless-stopped --name meaugo-runner `
    -v meaugo_runner:/runner -v /var/run/docker.sock:/var/run/docker.sock meaugo/runner:local
docker logs --tail 40 meaugo-runner
```

4. Comprueba que **meaugo-runner** aparezca **Online** o **Idle**. En **Actions → CD MeAugo → Run workflow**, elige `main` después de que CI apruebe ese commit. El trabajo alojado verifica el SHA. El runner comprueba la conexión a la base existente, aplica las migraciones y ejecuta las pruebas de humo por los cuatro dominios.

`docker stop meaugo-runner` detiene el runner. `docker start meaugo-runner` reutiliza el registro desde el volumen. El socket concede privilegios de Docker. Limita el runner a código confiable en el repositorio privado. Los contextos de compilación se envían al motor desde el cliente del runner. Los datos y TLS se montan por nombre de volumen. [Acceso al motor Docker](https://docs.docker.com/engine/install/linux-postinstall/#manage-docker-as-a-non-root-user) · [Seguridad de runners de GitHub](https://docs.github.com/en/actions/reference/security/secure-use#hardening-for-self-hosted-runners)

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
