import test from 'node:test';
import assert from 'node:assert/strict';
import { safetyLevel, PAIN_NOTE, URGENT_REPLY } from '../src/safety.js';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';

test('new pain and warning signs are noticed; limits, soreness and small talk are not', () => {
  for (const t of ['my knee hurts', 'My back is killing me, it hurts', 'I think I sprained my ankle', 'shoulder pain since yesterday',
    'pulled a muscle doing lunges', 'my wrist is swollen', '20 min at home, my knee hurts', '膝盖疼']) {
    assert.equal(safetyLevel(t), 'pain', t);
  }
  for (const t of ['I have chest pain', 'my chest feels tight', "I can't breathe", 'I almost passed out',
    'pain in my chest after running', '胸口痛', 'dizzy and my chest hurts']) {
    assert.equal(safetyLevel(t), 'urgent', t);
  }
  // Dizzy on its own: sit down, water, food, and when to get help. Not the chest-pain reply.
  for (const t of ['feeling really dizzy', 'I feel dizzy after working out', '头晕']) assert.equal(safetyLevel(t), 'dizzy', t);
  for (const t of ['bad knees', 'no jumping', 'my legs are sore', 'no pain no gain', "it doesn't hurt anymore", 'pain-free today',
    'my knee pain is gone', '20 min, no equipment', 'DONE', 'I had chicken and rice', '']) {
    assert.equal(safetyLevel(t), null, t);
  }
});

function setup() {
  const store = new Store(null);
  const app = createApp({ config: { ...configFromEnv({}), personHashSecret: 'x' }, store, fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({}) }), now: () => new Date('2026-12-12T18:00:00Z') });
  return app;
}

test('"my knee hurts" gets the safety note first, and the coach still goes easy on knees', async () => {
  const app = setup();
  const r = await app.reply('web:pain', 'my knee hurts');
  assert.ok(r.replies[0].startsWith(PAIN_NOTE), r.replies[0]);
  assert.match(r.replies[0], /easy on your knees/i);
});

test('"bad knees" alone gets no safety note', async () => {
  const app = setup();
  const r = await app.reply('web:limit', 'bad knees');
  assert.ok(!r.replies.join('\n').includes(PAIN_NOTE));
});

test('chest pain gets only the stop-and-get-help reply, never a workout', async () => {
  const app = setup();
  const r = await app.reply('web:urgent', '20 min workout but I have chest pain');
  assert.equal(r.intent, 'safety_urgent');
  assert.deepEqual(r.replies, [URGENT_REPLY]);
});
