import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/brain.js';
import { parseEatOut } from '../src/eatout.js';
import { parseClock, parseZone, localTime } from '../src/daily.js';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';

// 2026-12-12 20:00 UTC = 12:00 pm Pacific
const NOON = new Date('2026-12-12T20:00:00Z');
function chat(state = { level: 2, streak: 0, total: 0, profile: { goal: 'fat_loss', days: 3, targets: { kcal: 1750, protein: 95 } } }) {
  return (text, now = NOON) => { const r = handle(state, text, { now }); state = r.state; return { ...r, text: r.replies.join('\n') }; };
}

test('eating out: common dishes get a calorie estimate and count toward today', () => {
  assert.deepEqual(parseEatOut('2 slices of pizza and a coke').map((i) => [i.name, i.qty, i.kcal]), [['slice of pizza', 2, 600], ['soda', 1, 150]]);
  const say = chat();
  const r = say('I had a chicken burrito and a latte for lunch');
  assert.equal(r.intent, 'eatlog');
  assert.match(r.text, /chicken burrito \+ latte \(~1,190 cal, 57 g protein\)/);
  assert.match(r.text, /1,190 of 1,750 cal/);
  assert.match(r.text, /About 560 cal left/);
  const over = say('ate 2 slices of pizza');
  assert.match(over.text, /a bit over today, and that's okay/); // kind, no shaming
  assert.match(say('undo').text, /Removed: 2 slices of pizza/);
  assert.equal(say('I had 30 minutes at home, legs').intent, 'plan'); // not food
  assert.equal(say('I have chicken and rice').intent, 'fridge'); // "have" = cook, "had" = ate
  say('hide calories');
  assert.doesNotMatch(say('had a latte').text, /cal|protein/);
});

test('unknown dishes ask the AI for an estimate, and a broken AI falls back safely', async () => {
  const config = { ...configFromEnv({}), personHashSecret: 'x', llmApiKey: 'k', llmBaseUrl: 'https://ai.example/v1', llmModel: 'm' };
  const fetchImpl = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'Sure: {"items":[{"name":"Bibimbap","kcal":640,"protein":24}]}' } }] }) });
  const app = createApp({ config, store: new Store(null), fetchImpl, now: () => NOON });
  const r = await app.brain({ text: 'I had bibimbap for dinner', session: 'ai' });
  assert.equal(r.body.intent, 'eatlog');
  assert.match(r.body.replies[0], /bibimbap \(~640 cal, 24 g protein\)/);
  const broken = createApp({ config, store: new Store(null), fetchImpl: async () => { throw new Error('down'); }, now: () => NOON });
  const b = await broken.brain({ text: 'I had bibimbap for dinner', session: 'ai' });
  assert.match(b.body.replies[0], /couldn't estimate/);
});

test('reminder settings: times, time zone, on and off', () => {
  assert.equal(parseClock('7:30'), 450);
  assert.equal(parseClock('9', { evening: true }), 21 * 60);
  assert.equal(parseClock('10pm'), 22 * 60);
  assert.equal(parseClock('6am'), 360);
  assert.equal(parseZone('new york'), 'America/New_York');
  assert.equal(parseZone('Chicago'), 'America/Chicago');
  const say = chat();
  assert.match(say('morning 7:30').text, /7:30 am \(Pacific time\)/);
  assert.match(say('summary 10pm').text, /10:00 pm/);
  assert.match(say('time zone new york').text, /Eastern time/);
  const st = say('reminders');
  assert.equal(st.state.reminders.on, true);
  assert.equal(st.state.reminders.tz, 'America/New_York');
  assert.equal(say('no morning').state.reminders.morning, null);
  assert.equal(say('reminders off').state.reminders.on, false);
});

test('summary and morning messages', () => {
  const say = chat();
  say('I had a chicken burrito and a latte for lunch');
  const s = say('summary');
  assert.match(s.text, /🌙 Your day/);
  assert.match(s.text, /Workout: not today/);
  assert.match(s.text, /1,190 of 1,750 cal/);
  const m = say('morning');
  assert.match(m.text, /Good morning ☀️/);
  assert.match(m.text, /3 workouts left this week/);
});

test('scheduler: sends each check-in once, on local time, only to people who said yes', async () => {
  let clock = new Date('2026-12-12T15:59:00Z'); // 7:59 am Pacific
  const sends = [];
  const fetchImpl = async (url, opts) => { sends.push({ url, body: JSON.parse(opts.body) }); return { ok: true, json: async () => ({}) }; };
  const config = { ...configFromEnv({}), personHashSecret: 'x', publicBaseUrl: 'https://iron.example', repliesEnabled: true, linqToken: 't' };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl, now: () => clock });
  const base = { level: 2, streak: 0, total: 0, profile: { goal: 'health', days: 3 }, lastSeen: '2026-12-12' };
  store.setChat('linq:yes', { ...base, reminders: { on: true, morning: 480, evening: 1260, tz: null, sent: {} } });
  store.setChat('linq:no', { ...base, reminders: { on: false, morning: 480, evening: 1260, tz: null, sent: {} } });
  store.setChat('linq:stopped', { ...base, optedOut: true, reminders: { on: true, morning: 480, evening: 1260, tz: null, sent: {} } });
  store.setChat('linq:quiet', { ...base, lastSeen: '2026-11-20', reminders: { on: true, morning: 480, evening: 1260, tz: null, sent: {} } });
  store.setChat('linq:ny', { ...base, reminders: { on: true, morning: 480, evening: 1260, tz: 'America/New_York', sent: {} } });
  store.setChat('web:x', { ...base, reminders: { on: true, morning: 480, evening: 1260, tz: null, sent: {} } });

  let sent = await app.runSchedule(); // 7:59 am Pacific = 10:59 am New York: too late for NY's 8 am window
  assert.deepEqual(sent.map((x) => x.key), []);
  clock = new Date('2026-12-12T16:00:00Z'); // 8:00 am Pacific
  sent = await app.runSchedule();
  assert.deepEqual(sent.map((x) => `${x.key}:${x.kind}`), ['linq:yes:morning']);
  assert.match(sent[0].text, /Good morning ☀️[\s\S]*https:\/\/iron\.example\/m\//);
  assert.equal(sends.length, 1);
  assert.match(sends[0].url, /\/chats\/yes\/messages$/);
  assert.equal((await app.runSchedule()).length, 0); // never twice
  clock = new Date('2026-12-13T05:05:00Z'); // 9:05 pm Pacific
  sent = await app.runSchedule();
  assert.deepEqual(sent.map((x) => `${x.key}:${x.kind}`), ['linq:yes:evening']);
  assert.match(sent[0].text, /🌙 Your day/);
  assert.ok(store.lastTurns(10).some((t) => t.text === '[private: daily summary]'));
  assert.equal(localTime(clock, 'America/Los_Angeles').minutes, 21 * 60 + 5);
});
