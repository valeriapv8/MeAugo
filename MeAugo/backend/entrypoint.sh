#!/bin/sh
set -eu
if [ "${MEAUGO_MIGRAR_AL_ARRANQUE:-true}" = true ]; then
  npm run migrate -w backend
fi
exec "$@"
