import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';
import { downloadPhoto, parseDataUrl, mealName } from '../src/vision.js';

const NOW = new Date('2026-12-12T16:30:00Z'); // 8:30 am Pacific
const IMG = 'data:image/jpeg;base64,' + Buffer.from('fake jpeg bytes').toString('base64');
const MODEL_REPLY = JSON.stringify({ food: true, items: [
  { name: 'Fried egg', portion: '2 eggs', kcal: 182, protein: 12, carbs: 1, fat: 14 },
  { name: 'Toast', portion: '1 slice', kcal: 80, protein: 3, carbs: 15, fat: 1 },
], tip: 'Nice protein start.' });

function setup(content = MODEL_REPLY) {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, body: opts?.body ? JSON.parse(opts.body) : null });
    return { ok: true, status: 200, json: async () => ({ model: 'Qwen/Qwen3.8-27B', choices: [{ message: { content } }], usage: { prompt_tokens: 500, completion_tokens: 120 } }) };
  };
  const config = { ...configFromEnv({}), personHashSecret: 'x', llmApiKey: 'k', llmBaseUrl: 'https://ai.example/v1', llmModel: 'm', visionModel: 'Qwen/Qwen3.8-27B' };
  const store = new Store(null);
  return { app: createApp({ config, store, fetchImpl, now: () => NOW }), store, calls };
}

test('web photo: estimates the plate, logs it as one meal, UNDO removes it', async () => {
  const { app, store, calls } = setup();
  const r = await app.brain({ text: 'this is my breakfast today', image: IMG, session: 'p1' });
  assert.equal(r.status, 200);
  assert.equal(r.body.intent, 'photo_log');
  const text = r.body.replies[0];
  assert.match(text, /fried egg \(2 eggs\): ~180 cal/);
  assert.match(text, /Total: ~260 cal · 15 g protein · 16 g carbs · 15 g fat/);
  assert.match(text, /Saved as breakfast/);
  const sent = calls[0].body;
  assert.equal(sent.model, 'Qwen/Qwen3.8-27B');
  assert.equal(sent.messages[1].content[1].image_url.url, IMG);
  assert.equal(store.getChat('web:p1').foodLog.entries.length, 1);
  const u = await app.brain({ text: 'undo', session: 'p1' });
  assert.match(u.body.replies[0], /Removed: fried egg & toast \(photo\)/);
  assert.equal(store.getChat('web:p1').foodLog.entries.length, 0);
});

test('photo with no food, bad model output, or no key: a kind reply, nothing logged', async () => {
  let { app, store } = setup(JSON.stringify({ food: false }));
  let r = await app.brain({ image: IMG, session: 'p2' });
  assert.match(r.body.replies[0], /don't see any food/);
  assert.equal(store.getChat('web:p2')?.foodLog?.entries?.length ?? 0, 0);
  ({ app } = setup('sorry, no json'));
  r = await app.brain({ image: IMG, session: 'p3' });
  assert.match(r.body.replies[0], /couldn't read that photo[\s\S]*in words/);
  assert.equal((await app.brain({ image: 'data:text/html;base64,AAAA', session: 'p4' })).status, 400);
});

test('photo downloads only from Linq, never from a link someone typed', async () => {
  const seen = [];
  const fetchImpl = async (url) => { seen.push(url); return { ok: true, status: 200, headers: { get: () => 'image/jpeg' }, arrayBuffer: async () => new TextEncoder().encode('jpg').buffer }; };
  assert.equal(await downloadPhoto({ fetchImpl, url: 'https://evil.example/a.jpg' }), null);
  assert.equal(await downloadPhoto({ fetchImpl, url: 'http://cdn.linqapp.com/a.jpg' }), null);
  assert.equal(await downloadPhoto({ fetchImpl, url: 'https://cdn.linqapp.com.evil.example/a.jpg' }), null);
  const ok = await downloadPhoto({ fetchImpl, url: 'https://cdn.linqapp.com/attachments/x/photo.jpg' });
  assert.equal(ok.mime, 'image/jpeg');
  assert.deepEqual(seen, ['https://cdn.linqapp.com/attachments/x/photo.jpg']);
  assert.deepEqual(parseDataUrl('data:image/png;base64,iVBOR'), { mime: 'image/png', base64: 'iVBOR' });
  assert.equal(parseDataUrl('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.equal(mealName([{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }, { name: 'e' }]), 'a, b, c +2 (photo)');
});
