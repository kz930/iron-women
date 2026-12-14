// Sends each message to a fresh user who has finished setup, with the real model, and reports what the coach did.
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';
import { CASES } from './messages.mjs';

const config = { ...configFromEnv(process.env), personHashSecret: 'eval' };
const only = process.argv[2] ? new RegExp(process.argv[2], 'i') : null;
const rows = [];
let ok = 0;
for (const c of CASES.filter((c) => !only || only.test(c.text))) {
  const store = new Store(null);
  const app = createApp({ config, store, now: () => new Date('2026-12-14T19:00:00Z') });
  const s = 'e' + Math.random().toString(36).slice(2);
  if (c.onboard) {
    // Setup: answer up to the question she is on.
    await app.brain({ text: 'start', session: s });
    if (c.onboard === 'experience') await app.brain({ text: '1', session: s });
    if (c.onboard === 'days') { await app.brain({ text: '1', session: s }); await app.brain({ text: '1', session: s }); }
  } else {
    for (const t of ['start', 'skip']) await app.brain({ text: t, session: s });
    // Food style already set, so one message shows what it does.
    const st = store.getChat(`web:${s}`); st.food = { ...(st.food ?? {}), avoid: {}, shift: 0, styles: [], styleAsked: true }; store.setChat(`web:${s}`, st);
  }
  for (const t of c.before ?? []) await app.brain({ text: t, session: s });
  const r = await app.brain({ text: c.text, session: s });
  const intent = r.body?.intent ?? '?';
  const good = c.want.test(intent);
  if (good) ok++;
  rows.push(`${good ? '✅' : '❌'} ${c.text.padEnd(34)} → ${intent.padEnd(18)} ${good ? '' : (r.body?.replies?.[0] ?? '').replace(/\s+/g, ' ').slice(0, 70)}`);
}
console.log(rows.join('\n'));
console.log(`\n${ok}/${rows.length} understood`);
