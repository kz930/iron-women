import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, summaryMessage } from '../src/brain.js';
import { parseMove, dayRecord, KEEP_DAYS } from '../src/moves.js';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';

const NOW = new Date('2026-12-12T20:00:00Z'); // Sat Dec 12, 12:00 in Los Angeles
const TODAY = '2026-12-12';
function chat(profile = { goal: 'fat_loss', experience: 'some', days: 3, body: { weightKg: 60 } }) {
  let state = { level: 2, streak: 0, total: 0, profile, food: { avoid: {}, shift: 0, styles: [] } };
  const say = (text, now = NOW) => { const r = handle(state, text, { now, dashId: 'A'.repeat(22), dashUrl: (id) => `https://iron.example/me/${id}` }); state = r.state; return { ...r, text: r.replies.join('\n') }; };
  say.state = () => state;
  return say;
}

test('workouts she texts in are understood, with minutes, steps and her own calories', () => {
  assert.deepEqual(parseMove('ran 30 min'), { type: 'Run', met: 9.8, minutes: 30, kcal: null, steps: null });
  assert.equal(parseMove('did yoga for 45 minutes, 200 cal').kcal, 200);
  assert.equal(parseMove('i did pilates for 1 hour').minutes, 60);
  assert.equal(parseMove('went for a hike, 1.5 hours').minutes, 90);
  assert.equal(parseMove('walked 8000 steps').minutes, 80);
  assert.equal(parseMove('just walked 8k steps').steps, 8000);
  assert.equal(parseMove('lifted weights 40 mins').type, 'Strength');
  // Requests for a workout are not logs.
  assert.equal(parseMove('i have 30 minutes at home and want to work my legs'), null);
  assert.equal(parseMove('45 min gym, chest and shoulders'), null);
  assert.equal(parseMove('can you give me a 20 min run?'), null);
  assert.equal(parseMove('i ran').minutes, null); // no time: the coach asks how long
});

test('logging a workout by text: reply, streak and the day history; requests still get a plan', () => {
  const say = chat();
  const r = say('ran 30 min');
  assert.equal(r.intent, 'move_log');
  assert.match(r.text, /Logged: Run · 30 min · ~294 cal burned/); // 9.8 × 60 kg × 0.5 h
  assert.match(r.text, /Streak: 1 day/);
  const again = say('did yoga for 20 minutes, 60 cal');
  assert.match(again.text, /Yoga · 20 min · 60 cal burned/);
  assert.match(again.text, /more movement today/);
  assert.equal(say.state().streak, 1);
  assert.deepEqual(say.state().days[TODAY].workouts.map((w) => [w.type, w.source, w.kcalSource]), [['Run', 'self', 'estimate'], ['Yoga', 'self', 'you']]);
  assert.equal(say('I have 30 minutes at home and want to work my legs').intent, 'plan');
});

test('the coach workout (DONE) and food also go into the day history; the 9 pm summary shows it all', () => {
  const say = chat();
  say('I have 20 minutes at home, full body');
  assert.equal(say('done').intent, 'log');
  say('walked 6000 steps');
  say('I had a chicken burrito for lunch');
  const day = say.state().days[TODAY];
  assert.equal(day.workouts[0].source, 'coach');
  assert.match(day.workouts[0].type, /^Strength: /);
  assert.equal(day.food[0].meal, 'lunch');
  const summary = summaryMessage(say.state(), { now: new Date('2026-12-13T05:00:00Z') });
  assert.match(summary, /🏃 Moved: Strength: .* 20 min, Walk 60 min \(80 min total\) · ~\d+ cal burned/);
  say('undo');
  assert.equal(say.state().days[TODAY].food.length, 0);
});

test('hidden numbers: no calories in the workout reply', () => {
  const say = chat({ goal: 'health', hideNumbers: true });
  const r = say('swam 30 min');
  assert.doesNotMatch(r.text, /cal/);
});

test('history keeps 92 days', () => {
  const state = {};
  for (let i = 0; i < 100; i++) dayRecord(state, new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)).food.push({ name: 'x' });
  assert.equal(Object.keys(state.days).length, KEEP_DAYS);
  assert.ok(!state.days['2026-01-01']);
});

test('DASHBOARD sends a private link; NEW LINK replaces it; the page data follows the spec', async () => {
  const store = new Store(null);
  const config = { ...configFromEnv({ LINQ_PHONE_NUMBER: '+16506989504' }), personHashSecret: 'x', publicBaseUrl: 'https://iron.example' };
  const app = createApp({ config, store, now: () => NOW });
  const chatTo = async (text) => (await app.brain({ text, session: 'dash' })).body;
  await chatTo('skip');
  await chatTo('ran 25 min, 250 cal');
  await chatTo('I had a bagel for breakfast');
  const d = await chatTo('dashboard');
  assert.equal(d.intent, 'dashboard');
  const token = d.replies[0].match(/https:\/\/iron\.example\/me\/([A-Za-z0-9_-]{22})/)[1];
  const view = app.meView(token);
  assert.equal(view.today, TODAY);
  assert.equal(view.botNumber, '+16506989504');
  assert.equal(view.weekStartsOn, 1);
  assert.deepEqual(view.days[0].workouts, [{ type: 'Run', minutes: 25, kcal: 250, source: 'self' }]);
  assert.equal(view.days[0].food[0].meal, 'breakfast');
  assert.equal(app.meView('B'.repeat(22)), null);
  assert.equal(app.meView('../etc'), null);
  // The link is private: it never shows in the public live feed.
  const page = await new Promise((resolve) => app.http({ method: 'GET', url: '/api/feed', headers: {} }, { writeHead() {}, setHeader() {}, end: resolve }));
  assert.doesNotMatch(String(page ?? ''), /\/me\//);
  const fresh = await chatTo('new link');
  const token2 = fresh.replies[0].match(/\/me\/([A-Za-z0-9_-]{22})/)[1];
  assert.notEqual(token2, token);
  assert.equal(app.meView(token), null);
  assert.ok(app.meView(token2));
});

test('a sample workout during setup, then setup carries on where it was', () => {
  let state = null;
  const say = (text) => { const r = handle(state, text, { now: NOW }); state = r.state; return r; };
  say('goals');
  assert.match(say('1').replies[0], /Reply SAMPLE/);
  const sample = say('sample workout');
  assert.equal(sample.intent, 'plan');
  assert.match(sample.replies[0], /20-min Full-body workout[\s\S]*How much training experience/);
  assert.equal(state.onboarding, 'experience');
  const done = say('done');
  assert.equal(done.intent, 'log');
  assert.match(done.replies[0], /How much training experience/);
  assert.equal(say('2').intent, 'onboard_days');
});

test('several activities in one message are each logged; "250 cal" stays with its run', async () => {
  const { splitMoves } = await import('../src/moves.js');
  assert.deepEqual(splitMoves('ran 20 min yesterday and 30 today').map((m) => [m.type, m.minutes, m.when ?? null]), [['Run', 20, 'yesterday'], ['Run', 30, null]]);
  assert.deepEqual(splitMoves('swam 30 min and biked 45 min').map((m) => m.type), ['Swim', 'Cycling']);
  assert.ok(splitMoves('ran 5k and 2 miles yesterday').every((m) => m.when === 'yesterday'));
  assert.equal(splitMoves('ran 25 min, 250 cal'), null);
  assert.equal(splitMoves('ran 3 miles and had a smoothie'), null);
  const r = handle(handle(null, 'skip').state, 'ran 20 min yesterday and 30 today');
  assert.match(r.replies[0], /Logged for yesterday: Run · 20 min[\s\S]*Logged: Run · 30 min/);
  assert.equal(r.state.total, 2);
});
