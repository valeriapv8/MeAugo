#!/usr/bin/env bash
set -euo pipefail

publico=${MEAUGO_PUBLIC_HOST:-meaugo.test}
admin=${MEAUGO_ADMIN_HOST:-admin.meaugo.test}
api=${MEAUGO_API_HOST:-api.meaugo.test}
media=${MEAUGO_MEDIA_HOST:-media.meaugo.test}
modo=${MEAUGO_MODO_TLS:-local}
imagen=curlimages/curl:8.17.0

docker pull -q "$imagen" >/dev/null

solicitar() {
  local dominio=$1 puerto=$2
  shift 2
  local opciones=(--fail --silent --show-error --max-time 12 --connect-to "$dominio:$puerto:proxy:$puerto" "$@")
  if [[ "$puerto" == 443 && "$modo" == local ]]; then
    if [[ -n "${MEAUGO_CA_PEM:-}" ]]; then
      printf '%s\n' "$MEAUGO_CA_PEM"
    else
      docker compose exec -T proxy cat /etc/nginx/certs/fullchain.pem
    fi |
      docker run --rm -i --network meaugo_frontend --entrypoint sh "$imagen" \
        -ec 'certificado=$(mktemp); cat > "$certificado"; exec curl --cacert "$certificado" "$@"' sh "${opciones[@]}"
  else
    docker run --rm --network meaugo_frontend "$imagen" "${opciones[@]}"
  fi
}

docker compose ps
solicitar "$publico" 80 -D - -o /dev/null "http://$publico/" | grep -iq "^location: https://$publico/"
solicitar "$publico" 443 "https://$publico/api/v1/salud" | grep -q '"postgres":"ok"'
solicitar "$api" 443 "https://$api/api/v1/salud" | grep -q '"postgres":"ok"'
solicitar "$admin" 443 "https://$admin/usuarios" | grep -q 'Panel de monitoreo'
solicitar "$media" 443 "https://$media/salud" | grep -q '"almacenamiento":"ok"'

cabeceras=$(for intento in 1 2 3 4; do solicitar "$publico" 443 -D - -o /dev/null "https://$publico/"; done)
grep -iq '^X-Served-By: frontend-publico-a' <<< "$cabeceras"
grep -iq '^X-Served-By: frontend-publico-b' <<< "$cabeceras"
echo 'HTTPS, PostgreSQL, multimedia y dos réplicas públicas verificados.'
