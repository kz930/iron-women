import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/brain.js';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';

const NOON = new Date('2026-12-12T20:00:00Z'); // 12:00 pm Pacific
function chat(extra = {}) {
  let state = { level: 2, streak: 3, total: 5, profile: { goal: 'health', days: 3 }, food: { avoid: {}, shift: 0, styles: [] }, ...extra };
  const say = (text) => { const r = handle(state, text, { now: NOON }); state = r.state; return { ...r, text: r.replies.join('\n') }; };
  say.state = () => state;
  return say;
}

test('setting a workout reminder: times, "remind me" phrasing, and stopping it', () => {
  const say = chat();
  const r = say('workout 6pm');
  assert.equal(r.intent, 'reminders');
  assert.match(r.text, /remind you to work out every day at 6:00 pm \(Pacific time\)/);
  assert.match(r.text, /Text REMINDERS ON/); // check-ins were off: only the workout nudge is on
  assert.equal(say.state().reminders.workout, 18 * 60);
  assert.equal(say.state().reminders.morning, null);
  assert.equal(say.state().reminders.evening, null);

  assert.equal(say('remind me to work out at 5').state.reminders.workout, 17 * 60); // "5" means 5 pm
  assert.equal(say('workout reminder 7:30am').state.reminders.workout, 7 * 60 + 30);
  assert.match(say('workout reminder').text, /What time should I remind you[\s\S]*7:30 am/);
  assert.match(say('reminders').text, /💪 7:30 am/);
  assert.match(say('settings').text, /💪 7:30 am/);
  assert.match(say('no workout reminder').text, /No more workout reminders/);
  assert.equal(say.state().reminders.workout, null);
});

test('workout requests are not mistaken for reminders', () => {
  const say = chat();
  assert.equal(say('workout 30 min at home').intent, 'plan');
  assert.equal(say('done').intent, 'log');
  assert.equal(say('gym 45 min').intent, 'plan');
  assert.equal(say.state().reminders?.workout ?? null, null);
});

test('turning it on keeps existing morning and evening check-ins', () => {
  const say = chat({ reminders: { on: true, morning: 480, evening: 1260, tz: null, sent: {} } });
  const r = say('workout 6:30pm');
  assert.doesNotMatch(r.text, /Text REMINDERS ON/);
  assert.equal(say.state().reminders.morning, 480);
  assert.equal(say.state().reminders.evening, 1260);
});

test('scheduler: workout nudge at her time, once, and silent if she already moved', async () => {
  let clock = new Date('2026-12-13T02:00:00Z'); // 6:00 pm Pacific, Dec 12
  const sends = [];
  const fetchImpl = async (url, opts) => { sends.push({ url, body: JSON.parse(opts.body) }); return { ok: true, json: async () => ({}) }; };
  const config = { ...configFromEnv({}), personHashSecret: 'x', publicBaseUrl: 'https://iron.example', repliesEnabled: true, linqToken: 't' };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl, now: () => clock });
  const base = { level: 2, streak: 4, total: 9, profile: { goal: 'health', days: 3 }, lastSeen: '2026-12-12' };
  const reminders = () => ({ on: true, morning: null, evening: null, workout: 18 * 60, tz: null, sent: {} });
  store.setChat('linq:lazy', { ...base, reminders: reminders() });
  store.setChat('linq:trained', { ...base, reminders: reminders(), days: { '2026-12-12': { workouts: [{ name: 'Run', minutes: 30 }], food: [] } } });
  store.setChat('linq:period', { ...base, reminders: reminders(), cycle: { on: true, start: '2026-12-10', len: 28 } });

  const sent = await app.runSchedule();
  assert.deepEqual(sent.map((x) => `${x.key}:${x.kind}`).sort(), ['linq:lazy:workout', 'linq:period:workout']);
  const lazy = sent.find((x) => x.key === 'linq:lazy').text;
  assert.match(lazy, /💪 Workout time! 🔥 4 days streak/);
  assert.match(lazy, /30 min at home/);
  assert.match(sent.find((x) => x.key === 'linq:period').text, /Cycle day 3 \(period\)[^\n]*easy 20 min walk/);
  assert.equal(sends.length, 2);
  assert.equal((await app.runSchedule()).length, 0); // never twice the same day
  assert.ok(!store.lastTurns(10).some((t) => /Cycle day/.test(t.text))); // the public feed never shows the cycle line

  clock = new Date('2026-12-14T02:01:00Z'); // next day 6:01 pm: the trained one gets it now
  const next = await app.runSchedule();
  assert.ok(next.some((x) => x.key === 'linq:trained' && x.kind === 'workout'));
});

test('small typos in short commands still work; real words are never turned into commands', () => {
  const say = chat();
  assert.equal(say('settngs').intent, 'settings');
  assert.equal(say('Settings!').intent, 'settings');
  assert.match(say('dashbord').intent, /^dashboard/);
  assert.equal(say('remindrs').intent, 'reminders');
  say('20 min at home');
  assert.equal(say('i finsihed').intent, 'log');
  assert.equal(say('period started 4 days ago').intent, 'cycle_set'); // not "stats"
  assert.equal(say('purple banana').intent, 'unknown'); // nothing close: the normal help reply
});

test('a photo with no words gets a friendly reply instead of silence', async () => {
  const { normalizeInbound } = await import('../src/linq.js');
  const m = normalizeInbound({ event_type: 'message.received', data: { chat_id: 'c1', from: '+15550001111', is_from_me: false, is_group: false, message: { id: 'm1', parts: [{ type: 'media', url: 'https://x/y.jpg' }] } } });
  assert.equal(m.text, '');
  assert.deepEqual(m.media, [{ url: 'https://x/y.jpg', mime: null }]);
  const r = chat()('[photo]');
  assert.equal(r.intent, 'photo');
  assert.match(r.text, /can't see photos yet[\s\S]*30 min at home/);
});

test('calories today: English and Chinese questions show the log, Chinese meals get logged', () => {
  const say = chat();
  assert.match(say('今天吃了多少卡啊').text, /Nothing logged yet today/);
  say('I had a chicken burrito for lunch');
  const r = say('how many calories today');
  assert.equal(r.intent, 'eatlog_today');
  assert.match(r.text, /Today so far:[\s\S]*burrito[\s\S]*Total: ~/);
  assert.equal(say('今天吃了多少卡').intent, 'eatlog_today');
  assert.equal(say('午饭吃了三文鱼和薯条').intent, 'eatlog_ai'); // the app asks the model for the estimate
  assert.equal(say('how many calories should i eat').intent, 'onboard_body'); // the target question still works
});

test('period end: sets how long the period lasts, and the phase uses it', () => {
  const say = chat();
  assert.match(say('period started 4 days ago').text, /When it ends, text "period ended"/);
  const r = say('period ended yesterday');
  assert.equal(r.intent, 'cycle_set');
  assert.match(r.text, /Your period lasted 4 days/);
  assert.equal(say.state().cycle.periodLen, 4);
  assert.match(say('cycle').text, /Cycle day 5 \(follicular/);
  assert.match(chat()('my period is over').text, /When did that period start/);
});

test('sleep / later / tomorrow: no push to work out now', () => {
  const say = chat();
  say('skip');
  for (const t of ['i want to sleep', 'I might want to jog tomorrow', 'not now', 'im tired', '晚安']) {
    const r = say(t);
    assert.equal(r.intent, 'later', t);
    assert.doesNotMatch(r.text, /how much time/i, t);
  }
  assert.match(say('I want to sleep. maybe jog tomorrow').text, /Sleep well[\s\S]*jog tomorrow/);
  say('workout 7am');
  assert.match(say('gn').text, /nudge you at 7:00 am/);
  assert.equal(say('30 min run').intent, 'plan'); // a real request still gets a workout
});

test('"It is dessert. Not any meals." relabels the last logged food, not a meal plan', () => {
  const say = chat();
  say('skip');
  say('I had a chicken burrito and a latte');
  const r = say('It is dessert. Not any meals.');
  assert.equal(r.intent, 'eatlog_relabel');
  assert.match(r.text, /saved as dessert/);
  const food = Object.values(say.state().days)[0].food;
  assert.deepEqual(food.map((f) => f.meal), ['dessert', 'dessert']);
  assert.match(say('这是午饭').text, /已改成午餐/);
  assert.equal(say('what should i eat for lunch').intent, 'meals'); // real meal requests still work
  assert.match(chat()('it was lunch').text, /Nothing logged yet today/);
});
