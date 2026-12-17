import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';
import { EXERCISES } from '../src/exercises.js';
import { buildWorkout } from '../src/brain.js';

const NOW = new Date('2026-12-12T20:00:00Z');

function setup() {
  const config = { ...configFromEnv({}), personHashSecret: 'x', publicBaseUrl: 'https://iron.example' };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl: async () => ({ ok: true }), now: () => NOW });
  return { app, store };
}

test('every exercise the coach can pick has a how-to guide', () => {
  const names = new Set();
  for (const equipment of ['bodyweight', 'dumbbells', 'bands', 'gym']) {
    for (const focus of ['full', 'lower', 'upper', 'back', 'arms', 'core']) {
      for (const goal of [null, 'fat_loss', 'muscle', 'strength', 'health']) {
        for (let seed = 0; seed < 12; seed++) {
          buildWorkout({ minutes: 60, equipment, focus, level: 2, seed, goal }).exercises.forEach((e) => names.add(e.name));
        }
      }
    }
  }
  const missing = [...names].filter((n) => !EXERCISES[n]);
  assert.deepEqual(missing, []);
  for (const n of names) assert.equal(EXERCISES[n].steps.length, 3, n);
});

test('a workout reply includes a link and short cues; the page API returns the how-to', async () => {
  const { app } = setup();
  const r = await app.brain({ text: '30 min at home, legs', session: 's1' });
  const text = r.body.replies[0];
  assert.match(text, /Bodyweight squats: 3 rounds × 12 times \(sit back like into a chair\)/);
  const id = text.match(/https:\/\/iron\.example\/w\/([A-Za-z0-9_-]{12})/)[1];

  const view = app.workoutView(id);
  assert.match(view.title, /30-min Legs & glutes workout/);
  assert.equal(view.status, 'open');
  assert.equal(view.circuit, false);
  const squat = view.exercises.find((e) => e.name === 'Bodyweight squats');
  assert.equal(squat.sets, 3);
  assert.equal(squat.holdSec, null);
  assert.equal(squat.steps.length, 3);
  assert.match(squat.demo, /^https:\/\/www\.youtube\.com\/results\?search_query=/);
  const wall = view.exercises.find((e) => e.name === 'Wall sit');
  assert.equal(wall.holdSec, 40);
  assert.ok(!JSON.stringify(view).includes('s1')); // no chat or person ids on the public page
});

test('finishing on the page logs once, with feedback; a replaced or unknown link fails safely', async () => {
  const { app, store } = setup();
  const first = (await app.brain({ text: '20 min home', session: 's2' })).body.replies[0];
  const id1 = first.match(/\/w\/([A-Za-z0-9_-]{12})/)[1];

  const done = await app.finishWorkout(id1, { feedback: 'easy' });
  assert.equal(done.status, 200);
  assert.match(done.body.message, /Logged! Streak: 1 day/);
  assert.equal(store.getChat('web:s2').level, 3);

  const again = await app.finishWorkout(id1, { feedback: 'easy' });
  assert.equal(again.body.already, true);
  assert.equal(store.getChat('web:s2').total, 1);

  const a = (await app.brain({ text: '20 min home', session: 's3' })).body.replies[0].match(/\/w\/([A-Za-z0-9_-]{12})/)[1];
  await app.brain({ text: '25 min home', session: 's3' }); // newer workout replaces it
  assert.equal((await app.finishWorkout(a, {})).status, 409);
  assert.equal((await app.finishWorkout('nope', {})).status, 404);
  assert.equal(app.workoutView('../../etc'), null);
});

test('web test reply buttons match what the coach just asked', async () => {
  const { app } = setup();
  const labels = async (text) => (await app.brain({ text, session: 'chips' })).body.suggestions.map((s) => s.label);
  assert.equal((await app.brain({ text: 'hi', session: 'chips-hi' })).body.suggestions[0].label, '30 min at home, legs');
  assert.deepEqual(await labels('goals'), ['1 · Lose fat', '2 · Build muscle', '3 · Get stronger', '4 · Feel healthier']);
  assert.deepEqual(await labels('2'), ['1 · Just starting', '2 · Sometimes', '3 · Regularly', '💪 Show me a sample workout']);
  assert.equal((await labels('2'))[0], '2 days a week');
  assert.equal((await labels('3'))[0], 'Skip this');
  assert.equal((await labels('skip'))[0], '1 · I eat everything');
  assert.equal((await labels('1'))[0], '1 · Yes please');
  assert.equal((await labels('2'))[0], '30 min at home, legs');
  assert.equal((await labels('I have 30 minutes at home and want to work my legs'))[0], 'I finished it 💪');
  assert.equal((await labels('done'))[0], 'What should I eat today?');
});

test('a workout with home dumbbells offers a "No equipment today" button', async () => {
  const { app } = setup();
  const labels = async (text) => (await app.brain({ text, session: 'kit' })).body.suggestions.map((s) => s.label);
  assert.ok((await labels('20 min with dumbbells')).includes('No equipment today'));
  assert.ok(!(await labels('no weights')).includes('No equipment today'));
});

test('workout page has the warm-up and cool-down; a yoga page has neither and no level', async () => {
  const { app } = setup();
  const idOf = (r) => r.body.replies[0].match(/\/w\/([\w-]+)/)?.[1];
  const legs = await app.brain({ text: '30 min legs', session: 'mob' });
  const page = app.workoutView(idOf(legs));
  assert.equal(page.kind, 'strength');
  assert.deepEqual(page.warmup.map((x) => x.name), ['March in place', 'Leg swings (each side)', 'Hip circles', 'Slow half squats']);
  assert.equal(page.cooldown.at(-1).name, "Child's pose");
  const yoga = await app.brain({ text: '20 min yoga', session: 'mob2' });
  const flow = app.workoutView(idOf(yoga));
  assert.equal(flow.kind, 'flow');
  assert.deepEqual(flow.warmup, []);
  assert.match(flow.title, /20-min Yoga & stretch/);
  assert.ok(flow.exercises.every((e) => e.holdSec > 0));
  assert.equal((await app.brain({ text: '20 min yoga', session: 'mob3' })).body.suggestions[0].label, 'I finished it 🧘');
});

test('web buttons offer a stretch: after hello and under a workout', async () => {
  const { app } = setup();
  const labels = async (text, session) => (await app.brain({ text, session })).body.suggestions.map((s) => s.label);
  assert.ok((await labels('hi', 'st1')).includes('🧘 15 min stretch'));
  assert.ok((await labels('30 min legs', 'st2')).includes('🧘 Stretch instead'));
});

test('warm-up and cool-down moves on the page come with how-to for the timer', async () => {
  const { app } = setup();
  const r = await app.brain({ text: '30 min upper body', session: 'how' });
  const page = app.workoutView(r.body.replies[0].match(/\/w\/([\w-]+)/)[1]);
  assert.ok(page.warmup.every((x) => x.sec > 0 && x.steps.length === 3 && x.demo));
  assert.ok(page.cooldown.every((x) => x.steps.length === 3));
});

test('the home page and its own style files are served; nothing outside them is', async () => {
  const { app } = setup();
  const http = await import('node:http');
  const server = http.createServer(app.http).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const home = await (await fetch(`${base}/`)).text();
    assert.ok(home.includes('Fitness coach'), 'new home page');
    assert.ok(!home.includes('{{'), 'every placeholder is filled');
    for (const p of ['/assets/system.css', '/assets/system.js', '/assets/moments/liquid-type/moment.js', '/favicon.svg', '/share.jpg', '/credits.html']) {
      const r = await fetch(base + p);
      assert.equal(r.status, 200, p);
    }
    assert.match((await fetch(`${base}/assets/system.css`)).headers.get('content-type'), /text\/css/);
    for (const p of ['/assets/../../src/app.js', '/assets/%2e%2e/%2e%2e/.env', '/site/index.html', '/assets/nope.css']) {
      assert.notEqual((await fetch(base + p)).status, 200, p);
    }
  } finally { server.close(); }
});
