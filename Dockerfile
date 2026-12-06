# The app image: the site with the official packs built in, served by nginx. Works without
# internet. Configured when the container starts (docker/quantus-config.sh, docs/hosting.md):
# PACK_URLS, HOST_NAME, PRIVACY_CONTACT, IMPRINT_URL, PACKS_UPSTREAM.
#
#   git submodule update --init && docker build -t quantus-learning .

# The engine, compiled to WebAssembly (as npm run engine does).
FROM rust:1-bookworm AS engine
# Must match the wasm-bindgen pin in engine/Cargo.toml.
RUN rustup target add wasm32-unknown-unknown \
 && cargo install wasm-bindgen-cli --version 0.2.106 --locked
WORKDIR /src
COPY engine engine
COPY quantus quantus
RUN cargo build --release --target wasm32-unknown-unknown --manifest-path engine/Cargo.toml \
 && wasm-bindgen --target web --out-dir pkg engine/target/wasm32-unknown-unknown/release/quantus_learning_engine.wasm

# The site and the official packs.
FROM node:22-bookworm AS site
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
COPY --from=engine /src/pkg src/engine/pkg
RUN npx vite build && npm run packs \
 && (cd dist && ls -d packs/*/ | paste -sd, -) > pack-urls

FROM nginx:1-alpine
# The engine, the clips and the fonts need their types; nginx's own list has them.
RUN for type in 'application/wasm *wasm;' 'video/webm *webm;' 'font/woff2 *woff2;'; do \
      grep -Eq "$type" /etc/nginx/mime.types || { echo "mime.types lacks $type"; exit 1; }; \
    done
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/quantus-config.sh /docker-entrypoint.d/40-quantus-config.sh
COPY --from=site /src/pack-urls /etc/quantus/pack-urls
COPY --from=site /src/dist /usr/share/nginx/html
