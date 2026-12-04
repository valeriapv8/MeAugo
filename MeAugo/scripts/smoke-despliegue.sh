#!/usr/bin/env bash
set -euo pipefail

host=${MEAUGO_PUBLIC_HOST:-localhost}
modo=${MEAUGO_MODO_TLS:-local}
imagen=curlimages/curl:8.17.0

docker pull -q "$imagen" >/dev/null

solicitar() {
  local puerto=$1
  shift
  local opciones=(--fail --silent --show-error --max-time 12 --connect-to "$host:$puerto:proxy:$puerto" "$@")
  if [[ "$puerto" == 443 && "$modo" == local ]]; then
    printf '%s\n' "$MEAUGO_CA_PEM" |
      docker run --rm -i --network meaugo_frontend --entrypoint sh "$imagen" \
        -ec 'certificado=$(mktemp); cat > "$certificado"; exec curl --cacert "$certificado" "$@"' sh "${opciones[@]}"
  else
    docker run --rm --network meaugo_frontend "$imagen" "${opciones[@]}"
  fi
}

docker compose ps
puerto=80
origen="http://$host"
if [[ "$modo" == publico ]]; then
  solicitar 80 -D - -o /dev/null "http://$host/" | grep -iq "^location: https://$host/"
fi
if [[ "$modo" == publico || -n "${MEAUGO_CA_PEM:-}" ]]; then
  puerto=443
  origen="https://$host"
fi
salud=$(solicitar "$puerto" "$origen/api/v1/salud")
grep -q '"postgres":"ok"' <<< "$salud"
panel=$(solicitar "$puerto" "$origen/admin/usuarios")
grep -q 'Panel de monitoreo' <<< "$panel"
media=$(solicitar "$puerto" "$origen/media/salud")
grep -q '"almacenamiento":"ok"' <<< "$media"

cabeceras=$(for intento in 1 2 3 4; do solicitar "$puerto" -D - -o /dev/null "$origen/"; done)
grep -iq '^X-Served-By: frontend-publico-a' <<< "$cabeceras"
grep -iq '^X-Served-By: frontend-publico-b' <<< "$cabeceras"
echo "Rutas, PostgreSQL, multimedia y dos réplicas públicas verificados en $origen."
