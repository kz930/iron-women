import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';
import { signWebhook } from '../src/linq.js';

const SECRET = 'whsec_' + Buffer.from('test-secret-bytes-0123456789').toString('base64');
const NOW = new Date('2026-12-12T18:00:00Z');
const PHONE_A = '+14155550111';
const PHONE_B = '+14155550222';

// Mock fetch: records Linq sends and Merry Shipmas tracking calls. Nothing leaves this machine.
function mockFetch({ trackingFails = false } = {}) {
  const calls = { sends: [], tracks: [] };
  const fn = async (url, opts) => {
    const body = JSON.parse(opts.body);
    if (url.includes('merryshipmas')) {
      calls.tracks.push({ headers: opts.headers, body });
      if (trackingFails) throw new Error('network down');
      return { ok: true, status: 200 };
    }
    calls.sends.push({ url, headers: opts.headers, body });
    return { ok: true, status: 200, json: async () => ({}) };
  };
  return { fn, calls };
}

function setup({ repliesEnabled = true, trackingFails = false } = {}) {
  const config = {
    ...configFromEnv({}),
    linqToken: 'test-token',
    linqWebhookSecret: SECRET,
    repliesEnabled,
    personHashSecret: 'hash-secret',
    msIngestKey: 'ms-key',
    msProjectId: 'proj-123',
  };
  const store = new Store(null);
  const f = mockFetch({ trackingFails });
  const app = createApp({ config, store, fetchImpl: f.fn, now: () => NOW });
  return { app, store, calls: f.calls };
}

let counter = 0;
function inbound({ phone = PHONE_A, chatId = 'chat-a', text, eventId, messageId }) {
  counter += 1;
  const event = {
    api_version: 'v3',
    webhook_version: '2026-02-03',
    event_type: 'message.received',
    event_id: eventId ?? `evt-${counter}`,
    created_at: NOW.toISOString(),
    data: {
      chat: { id: chatId, is_group: false },
      id: messageId ?? `msg-${counter}`,
      direction: 'inbound',
      sender_handle: { handle: phone, is_me: false, service: 'iMessage' },
      parts: [{ type: 'text', value: text }],
      service: 'iMessage',
    },
  };
  return Buffer.from(JSON.stringify(event));
}

function signed(raw, { ts = Math.floor(NOW.getTime() / 1000), secret = SECRET } = {}) {
  const id = 'wh-' + crypto.randomUUID();
  return { 'webhook-id': id, 'webhook-timestamp': String(ts), 'webhook-signature': signWebhook({ id, ts, rawBody: raw.toString(), secret }) };
}

async function deliver(app, raw, headers = signed(raw)) {
  const r = await app.linqWebhook(raw, headers);
  await r.work;
  return r;
}

test('verified webhook gets a workout reply through Linq (mocked)', async () => {
  const { app, calls } = setup();
  const r = await deliver(app, inbound({ text: '30 min home legs' }));
  assert.equal(r.status, 200);
  assert.equal(calls.sends.length, 1);
  assert.match(calls.sends[0].url, /\/chats\/chat-a\/messages$/);
  assert.equal(calls.sends[0].headers.Authorization, 'Bearer test-token');
  assert.match(calls.sends[0].body.message.parts[0].value, /30-min Legs & glutes workout/);
});

test('bad signature, wrong secret and stale timestamp are rejected with no reply', async () => {
  const { app, calls } = setup();
  const raw = inbound({ text: 'hi' });
  const h = signed(raw);
  assert.equal((await app.linqWebhook(raw, { ...h, 'webhook-signature': 'v1,AAAA' })).status, 401);
  const wrong = 'whsec_' + Buffer.from('other').toString('base64');
  assert.equal((await app.linqWebhook(raw, signed(raw, { secret: wrong }))).status, 401);
  assert.equal((await app.linqWebhook(raw, signed(raw, { ts: Math.floor(NOW.getTime() / 1000) - 301 }))).status, 401);
  assert.equal((await app.linqWebhook(raw, {})).status, 401);
  assert.equal(calls.sends.length, 0);
});

test('duplicate delivery of the same event is processed once', async () => {
  const { app, calls, store } = setup();
  const raw = inbound({ text: '20 min home', eventId: 'evt-dup', messageId: 'msg-dup' });
  const first = await deliver(app, raw);
  const second = await deliver(app, raw); // Linq retry: same event, new signature
  assert.equal(first.body.received, true);
  assert.equal(second.body.duplicate, true);
  assert.equal(calls.sends.length, 1);
  assert.equal(calls.tracks.length, 1);
  assert.equal(store.getChat('linq:chat-a').active.minutes, 20);
});

test('separate chats keep separate progress', async () => {
  const { app, store } = setup();
  await deliver(app, inbound({ text: '20 min home' }));
  await deliver(app, inbound({ text: 'done' }));
  await deliver(app, inbound({ phone: PHONE_B, chatId: 'chat-b', text: 'done' }));
  assert.equal(store.getChat('linq:chat-a').total, 1);
  assert.equal(store.getChat('linq:chat-b').total, 0);
});

test('real replies stay off unless enabled', async () => {
  const { app, calls } = setup({ repliesEnabled: false });
  await deliver(app, inbound({ text: 'START' }));
  assert.equal(calls.sends.length, 0);
});

test('tracking sends only a hashed id on channel linq, and its failure never blocks the reply', async () => {
  const { app, calls } = setup({ trackingFails: true });
  await deliver(app, inbound({ text: 'START' }));
  assert.equal(calls.sends.length, 1);
  assert.equal(calls.tracks.length, 1);
  const t = calls.tracks[0];
  assert.equal(t.headers['X-MS-Ingest-Key'], 'ms-key');
  assert.equal(t.body.channel, 'linq');
  assert.equal(t.body.project_id, 'proj-123');
  // Same formula as the official Merry Shipmas starter: HMAC(MS_INGEST_KEY, `${project}:linq:${sender}`)
  const expected = 'u_' + crypto.createHmac('sha256', 'ms-key').update(`proj-123:linq:${PHONE_A}`).digest('hex').slice(0, 24);
  assert.equal(t.body.hashed_person_id, expected);
  assert.deepEqual(Object.keys(t.body).sort(), ['channel', 'hashed_person_id', 'project_id']);
  const sent = JSON.stringify(t);
  assert.ok(!sent.includes('4155550111') && !sent.includes('START'));
});

test('our own outbound echoes are ignored', async () => {
  const { app, calls } = setup();
  const own = JSON.parse(inbound({ text: 'hi' }).toString());
  own.data.sender_handle.is_me = true;
  const ownRaw = Buffer.from(JSON.stringify(own));
  assert.equal((await deliver(app, ownRaw)).body.ignored, 'not_direct_text');
  assert.equal(calls.sends.length, 0);
});

test('/api/turns shows at most 5 turns with no phone numbers or emails', async () => {
  const { app, store } = setup();
  await deliver(app, inbound({ text: 'START' }));
  await deliver(app, inbound({ text: 'my number is +1 (415) 555-0199 and mail me at kay@example.com, 30 min home' }));
  const turns = store.lastTurns(5);
  assert.equal(turns.length, 4);
  const dump = JSON.stringify(turns);
  assert.ok(!dump.includes('555-0199') && !dump.includes('example.com') && !dump.includes('4155550111'));
  assert.match(dump, /\[number\]/);
  assert.match(turns[0].person, /^u_/);
});

test('web brain test endpoint replies without sending iMessage', async () => {
  const { app, calls } = setup();
  const r = await app.brain({ text: '25 min bands upper', session: 'judge-1' });
  assert.equal(r.status, 200);
  assert.equal(r.body.simulated, true);
  assert.match(r.body.replies[0], /25-min Upper-body workout \(bands/);
  assert.equal(calls.sends.length, 0);
});

test('older 2025-01-01 webhook shape is understood too', async () => {
  const { app, calls } = setup();
  const raw = Buffer.from(JSON.stringify({
    event_type: 'message.received', event_id: 'evt-old',
    data: { chat_id: 'chat-old', from: PHONE_A, is_from_me: false, is_group: false, message: { id: 'm-old', parts: [{ type: 'text', value: '15 min home' }] } },
  }));
  await deliver(app, raw);
  assert.match(calls.sends[0].url, /chat-old/);
});
