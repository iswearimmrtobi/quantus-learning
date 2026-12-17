# Hosting Quantus Learning

Quantus Learning runs entirely in the browser: the server only hands out files. Every way below
serves the same build, which loads everything relative to its page, so it works at the root of a
domain or in any folder (`https://example.org/courses/electronics/`).

What the site loads is listed in `config.json` next to `index.html`:

```json
{
  "packs": ["packs/electrical/", "packs/maths/"],
  "host": "Hochschule Musterstadt",
  "privacyContact": "datenschutz@hs-musterstadt.example",
  "imprint": "https://www.hs-musterstadt.example/impressum"
}
```

| Key | What it is |
|---|---|
| `packs` | The content packs to load, in order, relative to `config.json` (or full URLs). Of two packs with the same subject, the later one wins. |
| `host` | Who runs and serves the site. The privacy notice names them as responsible and as the host. Left out, the notice says that this copy names no one: **set it** when you host a copy. |
| `privacyContact` | An e-mail address or URL for privacy questions, shown in the privacy notice. |
| `imprint` | The URL of your imprint (Impressum), linked in the footer. Left out, there is no link. |
| `hostedBy` | `"github-pages"` only when GitHub Pages serves the files: the notice then names GitHub as the host, with its privacy statement. |

A build (`npm run build`, the zips, the images) names no one: only the official site's Pages
deploy adds its own texts (`scripts/site-config.mjs`, run with `HOST_NAME` and the others set,
writes them into a built `config.json`).

The privacy notice also says that the site uses no cookies or tracking and loads nothing from other
servers. That stays true as long as your packs are served from the same server as the app.

The teachers' pages (`#/teacher`: links, answer keys, printing, class sets, and
`#/teacher/results` for the result codes learners send) need nothing from the server either: they
work out everything in the browser, and links a teacher saves stay in its local storage. A result
code names its subject, lesson and seed; the results page lists the stations of tasks from the packs
your copy loads, and of others only their numbers.

## Trust

**Packs are code.** A pack is a JavaScript module that runs in the learner's browser with the
same rights as the app; there is no sandbox. Only install packs whose sources you have read or whose
authors you trust, and only list pack URLs you control.

## 1. GitHub Pages (the official site)

A merge into `master` publishes the site and the official packs (`.github/workflows/pages.yml`).
The Pages step alone sets the official site's texts (`HOST_NAME`, `PRIVACY_CONTACT`,
`HOSTED_BY=github-pages`). A fork publishing its own Pages site sets its own there.

## 2. The static zip

Each release has `quantus-learning-<date>.zip`: the whole site with the official packs, ready for
any static web server (nginx, Apache, a university web space).

1. Unzip it into a folder the server serves.
2. Edit `config.json` (above): at least `host`.
3. Make sure the server sends `application/wasm` for `.wasm`, `video/webm` for `.webm` and
   `font/woff2` for `.woff2` (current nginx and Apache do).

To add a pack, unzip its `pack-<subject>-<date>.zip` (or your own build, below) into `packs/` and
list it in `config.json`. To build the zip yourself: `npm run build` (see the README) gives the same
in `dist/`.

## 3. A single container

The image `ghcr.io/iswearimmrtobi/quantus-learning` is the site with the official packs built in,
served by nginx on port 80. It needs no internet access.

```sh
docker run -d -p 8080:80 \
  -e HOST_NAME="Hochschule Musterstadt" \
  -e PRIVACY_CONTACT="datenschutz@hs-musterstadt.example" \
  -e IMPRINT_URL="https://www.hs-musterstadt.example/impressum" \
  ghcr.io/iswearimmrtobi/quantus-learning:latest
```

Open <http://localhost:8080>. The container writes `config.json` from its environment each time it
starts:

| Variable | Default | |
|---|---|---|
| `PACK_URLS` | the built-in packs | Packs to load, comma-separated, relative to the page or full URLs |
| `HOST_NAME` | — (no one named; the container logs a warning) | `host` |
| `PRIVACY_CONTACT` | — | `privacyContact` |
| `IMPRINT_URL` | — (no link) | `imprint` |
| `HOSTED_BY` | — | `hostedBy` |
| `PACKS_UPSTREAM` | — (the built-in packs) | A packs server, e.g. `http://packs:8080`, served at `/packs/` instead of the built-in packs |

Tags: `latest` and one per release (`2026-12-06.42`). To build the image from a checkout:
`git submodule update --init && docker build -t quantus-learning .`

## 4. The compose stack, with your own packs

`compose.yaml` runs the app and a packs container. The packs container builds every pack in the
mounted `./content/<subject>/` when it starts, typechecks and bundles it (a pack of the format 2,
with a `pack.yaml`, it checks and builds to `pack.json`), and serves it; the app proxies `/packs/`
to it. New lessons and subjects need no new image.

```sh
git clone --recurse-submodules https://github.com/iswearimmrtobi/quantus-learning.git
cd quantus-learning
# set HOST_NAME, PRIVACY_CONTACT, IMPRINT_URL and PACK_URLS in compose.yaml
docker compose up -d
```

Write a lesson or a subject in `content/` as `docs/authoring.md` describes (`npm run new-lesson`,
`npm run new-subject`), then:

```sh
docker compose exec packs rebuild              # every pack
docker compose exec packs rebuild electrical   # just this one
```

and reload the page. A restart (`docker compose restart packs`) rebuilds every pack too. A new
subject must also be added to `PACK_URLS` (then `docker compose up -d` to apply it).

`rebuild` prints what went wrong for a pack that does not typecheck or bundle, or for a pack of the
format 2 every error with its file and line (and its warnings), and keeps serving
the version built before, so a mistake never takes a subject offline. The packs container runs no
tests: run `npm test` on your machine, or let CI do it in a pull request.

The packs image (`ghcr.io/iswearimmrtobi/quantus-learning-packs`) carries the official packs, which
it serves when nothing is mounted at `/content`. To build it from a checkout:
`docker build -f packs-server/Dockerfile -t quantus-learning-packs .`

## Behind a reverse proxy

Serve the app container (or the static files) at any path; nothing in the site is absolute. TLS,
access control and logs are the proxy's job. Whatever your proxy logs belongs in your privacy
notice: the built-in wording mentions only the server's request logs.
