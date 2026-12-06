#!/bin/sh
# Runs as the container starts (nginx's /docker-entrypoint.d/). Writes the site's config.json from
# the environment, and where /packs/ comes from:
#   PACK_URLS        packs to load, comma-separated, relative to the page (default: the built-in ones)
#   HOST_NAME        who runs and serves the site, for the privacy notice (default: no one named, with a warning)
#   PRIVACY_CONTACT  an e-mail address or URL for privacy questions
#   IMPRINT_URL      the imprint, linked in the footer
#   HOSTED_BY        "github-pages" only when the files are served by GitHub Pages
#   PACKS_UPSTREAM   the packs container (e.g. http://packs:8080), served as /packs/
set -eu

html=/usr/share/nginx/html

# A JSON string of $1.
json() {
  printf '"%s"' "$(printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g' | tr -d '\000-\037')"
}

urls=${PACK_URLS:-$(cat /etc/quantus/pack-urls)}
packs=
old_ifs=$IFS
IFS=,
for url in $urls; do
  url=$(printf '%s' "$url" | tr -d ' ')
  [ -n "$url" ] || continue
  packs="${packs:+$packs, }$(json "$url")"
done
IFS=$old_ifs

{
  printf '{\n  "packs": [%s]' "$packs"
  [ -z "${HOST_NAME:-}" ] || printf ',\n  "host": %s' "$(json "$HOST_NAME")"
  [ -z "${PRIVACY_CONTACT:-}" ] || printf ',\n  "privacyContact": %s' "$(json "$PRIVACY_CONTACT")"
  [ -z "${IMPRINT_URL:-}" ] || printf ',\n  "imprint": %s' "$(json "$IMPRINT_URL")"
  [ -z "${HOSTED_BY:-}" ] || printf ',\n  "hostedBy": %s' "$(json "$HOSTED_BY")"
  printf '\n}\n'
} > "$html/config.json"
echo "quantus-config: config.json lists ${packs:-no packs}"
[ -n "${HOST_NAME:-}" ] || echo "quantus-config: WARNING: HOST_NAME is not set; the privacy notice names no one responsible. Set HOST_NAME and PRIVACY_CONTACT (docs/hosting.md)." >&2

mkdir -p /etc/nginx/quantus
if [ -n "${PACKS_UPSTREAM:-}" ]; then
  cat > /etc/nginx/quantus/packs.conf <<CONF
location /packs/ {
    proxy_pass ${PACKS_UPSTREAM%/}/;
    proxy_set_header Host \$host;
}
CONF
  echo "quantus-config: /packs/ from $PACKS_UPSTREAM"
else
  cat > /etc/nginx/quantus/packs.conf <<'CONF'
location /packs/ {
    add_header Cache-Control "no-cache";
}
CONF
fi
