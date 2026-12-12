import http from 'node:http';
import { createApp, configFromEnv } from './app.js';
import { Store } from './store.js';

const config = configFromEnv();
if (!config.personHashSecret) {
  console.error('PERSON_HASH_SECRET is missing. Copy .env.example to .env and fill it in.');
  process.exit(1);
}
const store = new Store(process.env.DATA_FILE ?? new URL('../data/state.json', import.meta.url).pathname);
const app = createApp({ config, store, log: (line) => console.log(line) });

// Daily check-ins: look once a minute for anyone whose morning or evening time has come.
const tick = () => app.runSchedule().catch((err) => console.log(`check-in error: ${err.message}`));
setInterval(tick, 60_000).unref();
setTimeout(tick, 5_000).unref();

http.createServer(app.http).listen(config.port, () => {
  console.log(`Iron Women running at http://localhost:${config.port}`);
  console.log(`Linq webhook: ${config.linqWebhookSecret ? 'verified' : 'NOT configured (returns 503)'} · real replies: ${config.repliesEnabled && config.linqToken ? 'ON' : 'off (dry run)'} · user tracking: ${config.msIngestKey ? 'on' : 'off'} · AI fallback: ${config.llmApiKey ? 'on' : 'off'}`);
  console.log('Daily check-ins: on (sent only while this server is running)');
});
