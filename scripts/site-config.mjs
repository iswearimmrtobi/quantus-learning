// Adds who runs the site to <dist>/config.json, from the environment (as the app image's
// docker/quantus-config.sh does when the container starts):
//   HOST_NAME        who runs and serves the site
//   PRIVACY_CONTACT  an e-mail address or URL for privacy questions
//   IMPRINT_URL      the imprint, linked in the footer
//   HOSTED_BY        "github-pages": the privacy notice speaks of GitHub as the host
// The build itself names no one (npm run packs writes only the packs); the official site's texts
// are set by the Pages step of CI.
//
//   HOST_NAME=… node scripts/site-config.mjs dist
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const file = join(resolve(process.argv[2] ?? 'dist'), 'config.json');
const config = JSON.parse(readFileSync(file, 'utf8'));
const fields = { host: 'HOST_NAME', privacyContact: 'PRIVACY_CONTACT', imprint: 'IMPRINT_URL', hostedBy: 'HOSTED_BY' };
for (const [key, name] of Object.entries(fields)) {
  const value = process.env[name]?.trim();
  if (value) config[key] = value;
  else delete config[key];
}
writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
console.log(`${file}: ${Object.keys(fields).filter((key) => key in config).join(', ') || 'no one named'}`);
