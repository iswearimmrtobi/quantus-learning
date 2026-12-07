#!/bin/sh
# The packs container: builds every mounted pack, then serves them. A pack that fails to build is
# reported and left out; the others are served all the same.
cd /app
mkdir -p "${PACKS_DIR:-/srv/packs}"
node /app/packs-server/rebuild.mjs || echo "Some packs did not build; fix them and run: rebuild"
exec node /app/packs-server/serve.mjs
