set -euo pipefail
umask 077

if [[ ! -x /runner/config.sh ]]; then
  cp -a /opt/actions-runner/. /runner/
  chown -R runner:runner /runner
fi

if [[ -S /var/run/docker.sock ]]; then
  gid=$(stat -c '%g' /var/run/docker.sock)
  group=$(getent group "$gid" | cut -d: -f1 || true)
  if [[ -z "$group" ]]; then
    groupadd -g "$gid" docker-host
    group=docker-host
  fi
  usermod -aG "$group" runner
fi

cd /runner
case "${1:-ejecutar}" in
  verificar)
    [[ -S /var/run/docker.sock ]] || { echo 'Monta el socket del motor Docker.' >&2; exit 1; }
    gosu runner docker version --format '{{.Server.Os}} {{.Server.Version}}'
    gosu runner docker compose version
    exec gosu runner ./bin/Runner.Listener --version
    ;;
  registrar)
    : "${RUNNER_URL:?Define RUNNER_URL con la URL privada del repositorio}"
    [[ ! -f .runner ]] || { echo 'Este volumen ya contiene un registro.' >&2; exit 1; }
    IFS= read -rs token
    token=$(printf '%s' "$token" | tr -d '[:space:]')
    [[ -n "$token" ]] || { echo 'Se requiere un token de registro por stdin.' >&2; exit 1; }
    gosu runner ./config.sh --unattended --url "$RUNNER_URL" --token "$token" \
      --name meaugo-runner --labels meaugo --work _work
    unset token
    ;;
  ejecutar)
    [[ -f .runner ]] || { echo 'Registra primero el runner.' >&2; exit 1; }
    [[ -S /var/run/docker.sock ]] || { echo 'Monta el socket del motor Docker.' >&2; exit 1; }
    exec gosu runner ./run.sh
    ;;
  *) echo 'Comandos válidos: verificar, registrar o ejecutar.' >&2; exit 1 ;;
esac
