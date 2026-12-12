// Points Linq at the deployed server: creates a permanent webhook for incoming messages
// and stores its signing secret on Railway as LINQ_WEBHOOK_SECRET. The secret is never printed.
// Usage: npm run deploy:webhook -- https://your-app.up.railway.app
import { spawnSync } from 'node:child_process';

const base = (process.argv[2] ?? '').replace(/\/$/, '');
if (!/^https:\/\//.test(base)) {
  console.error('Give the public https address, for example: npm run deploy:webhook -- https://iron-women.up.railway.app');
  process.exit(1);
}
const url = `${base}/webhooks/linq`;
const created = spawnSync('npx', ['--yes', '@linqapp/cli', 'webhooks', 'create', '--url', url, '--events', 'message.received', '--json'], { encoding: 'utf8' });
const out = `${created.stdout}\n${created.stderr}`;
const secret = out.match(/whsec_[A-Za-z0-9+/=]+/)?.[0];
const id = out.match(/"id"\s*:\s*"([^"]+)"/)?.[1];
if (created.status !== 0 || !secret) {
  console.error('✖ Linq did not create the webhook (or gave no secret). Are you logged in (npx @linqapp/cli login)?');
  process.exit(1);
}
const saved = spawnSync('npx', ['--yes', '@railway/cli@5', 'variables', '--set-from-stdin', 'LINQ_WEBHOOK_SECRET'], { input: secret, encoding: 'utf8' });
if (saved.status !== 0) {
  console.error(`✖ Webhook ${id ?? ''} was created, but saving its secret to Railway failed. Delete it with: npx @linqapp/cli webhooks delete ${id ?? '<id>'}`);
  process.exit(1);
}
console.log(`✔ Linq webhook ${id ?? ''} → ${url}`);
console.log('✔ Signing secret saved on Railway as LINQ_WEBHOOK_SECRET (not printed). Railway will redeploy.');
