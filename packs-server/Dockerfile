# The packs container: builds the content packs mounted at /content/<subject>/ when it starts and
# on `rebuild`, and serves them on :8080 (the app's nginx proxies /packs/ here). Without a mount it
# serves the official packs. See docs/hosting.md.
#
#   git submodule update --init && docker build -f packs-server/Dockerfile -t quantus-learning-packs .
FROM node:22-alpine
WORKDIR /app
COPY packs-server/package.json packs-server/package-lock.json ./
RUN npm ci --omit=dev
# What a pack is built with: the SDK and the Quantus helpers (and their texts, for the typecheck),
# and the app's world code, which draws each pack's world map ahead (world.json); for a pack of
# the format 2, the pack build, the format's schemas and what lists a pack's subject.
COPY scripts/build-packs.mjs scripts/world-code.mjs scripts/
COPY src/format src/format
COPY src/interpreter src/interpreter
COPY spec/schema spec/schema
COPY sdk sdk
COPY src/world src/world
COPY src/worksheet/map.ts src/worksheet/
COPY quantus/desktop/src quantus/desktop/src
COPY quantus/locales quantus/locales
COPY packs-server packs-server
COPY content /content
RUN ln -s /app/packs-server/rebuild /usr/local/bin/rebuild
ENV CONTENT_DIR=/content PACKS_DIR=/srv/packs PORT=8080
EXPOSE 8080
CMD ["/app/packs-server/start.sh"]
