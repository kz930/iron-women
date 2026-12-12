// Copies the settings in .env to your Railway service, without printing any values.
// Each value goes to the Railway CLI through stdin, never on the command line.
// Usage: npm run deploy:env
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const KEYS = [
  'PERSON_HASH_SECRET', 'LINQ_API_TOKEN', 'LINQ_API_BASE_URL', 'LINQ_PHONE_NUMBER', 'LINQ_REPLIES_ENABLED',
  'MS_INGEST_KEY', 'MS_PROJECT_ID', 'MS_PROJECT_SLUG', 'MS_USERS_ENDPOINT', 'COACH_TZ',
  'NEBIUS_API_KEY', 'NEBIUS_BASE_URL', 'NEBIUS_MODEL_ID', 'LLM_API_KEY', 'LLM_BASE_URL', 'LLM_MODEL',
];
// Set here, not copied: where data lives on the Railway volume.
const FIXED = { DATA_FILE: '/data/state.json' };

const env = {};
for (const line of fs.readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
}

const set = (key, value) => {
  const r = spawnSync('npx', ['--yes', '@railway/cli@5', 'variables', '--set-from-stdin', key, '--skip-deploys'], { input: value, encoding: 'utf8' });
  if (r.status !== 0) {
    console.error(`✖ ${key}: Railway refused it. Are you logged in (npx @railway/cli@5 login) and linked to the project?`);
    process.exit(1);
  }
  console.log(`✔ ${key}`);
};

for (const key of KEYS) if (env[key]) set(key, env[key]);
for (const [key, value] of Object.entries(FIXED)) set(key, value);
const missing = ['PERSON_HASH_SECRET', 'LINQ_API_TOKEN'].filter((k) => !env[k]);
if (missing.length) console.log(`! Not in .env: ${missing.join(', ')}`);
console.log('Done. Values were sent to Railway only; nothing was printed.');
