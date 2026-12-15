import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/brain.js';
import { parseBody, computeTargets } from '../src/body.js';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';
import { signWebhook } from '../src/linq.js';

const NOW = new Date('2026-12-12T20:00:00Z');
function chat() {
  let state = null;
  return (text) => { const r = handle(state, text, { now: NOW }); state = r.state; return { ...r, text: r.replies.join('\n') }; };
}

test('reads height, weight and age in metric or US units', () => {
  assert.deepEqual(parseBody('165 cm, 60 kg, 25'), { heightCm: 165, weightKg: 60, age: 25 });
  assert.deepEqual(parseBody(`5'5", 130 lb, 25`), { heightCm: 165, weightKg: 59, age: 25 });
  assert.deepEqual(parseBody('I am 30, 1.70m 75kg'), { heightCm: 170, weightKg: 75, age: 30 });
  assert.deepEqual(parseBody('25', { heightCm: 165, weightKg: 60 }), { age: 25 });
});

test('targets: Mifflin-St Jeor, gentle deficit, never too low, no target under 18', () => {
  const base = { heightCm: 165, weightKg: 60, age: 25, days: 3 };
  // BMR = 600 + 1031.25 - 125 - 161 = 1345.25; × 1.55 = 2085 -> maintain 2100
  assert.equal(computeTargets({ ...base, goal: 'health' }).kcal, 2100);
  assert.equal(computeTargets({ ...base, goal: 'fat_loss' }).kcal, 1750); // 15% under
  assert.equal(computeTargets({ ...base, goal: 'muscle' }).kcal, 2300); // 10% over
  assert.equal(computeTargets({ ...base, goal: 'muscle' }).protein, 110); // 1.8 g/kg
  assert.ok(computeTargets({ heightCm: 150, weightKg: 45, age: 60, days: 1, goal: 'fat_loss' }).kcal >= 1200);
  const light = computeTargets({ ...base, weightKg: 48, goal: 'fat_loss' }); // BMI 17.6
  assert.equal(light.kcal, light.maintain); // no deficit when already light
  assert.equal(computeTargets({ ...base, age: 16, goal: 'fat_loss' }).minor, true);
});

test('onboarding asks body numbers and food needs; both can be skipped, and partial answers are completed', () => {
  const say = chat();
  say('goals'); say('1'); say('2');
  assert.equal(say('3').intent, 'onboard_body');
  assert.equal(say('165 cm and 60 kg').intent, 'body_partial');
  const pace = say('25');
  assert.equal(pace.intent, 'onboard_pace');
  assert.match(pace.text, /How fast do you want to lose fat/);
  const saved = say('skip'); // skip = steady
  assert.equal(saved.intent, 'body_saved');
  assert.match(saved.text, /About 1,650 calories \(you burn about 2,100, so ~450 less each day\)/);
  assert.match(saved.text, /About 95 g protein/);
  assert.match(saved.text, /any food needs/);
  assert.equal(say('2').intent, 'onboard_reminders');
  const done = say('no');
  assert.equal(done.intent, 'onboard_done');
  assert.match(done.text, /Lose fat · trains sometimes · 3 days a week · vegetarian/);
  assert.equal(say('meals').intent, 'onboard_style');
  const meals = say('skip');
  assert.match(meals.text, /🎯 Your target: about 1,650 calories · 95 g protein/);
  assert.match(meals.text, /📊 Total: about [\d,]+ calories/);
  assert.match(meals.text, /Breakfast: .+ \(~\d+ cal, \d+ g protein\)/);
  assert.doesNotMatch(meals.text, /chicken|salmon|tuna|shrimp|turkey/i);
  say('HIDE CALORIES');
  const hidden = say('other');
  assert.doesNotMatch(hidden.text, /calories|g protein/);
  assert.equal(say('Delete my data').intent, 'body_deleted');
  assert.equal(say('show calories').state.profile.targets, undefined);

  const skipper = chat();
  skipper('goals'); skipper('4'); skipper('1'); skipper('2');
  assert.equal(skipper('skip').intent, 'onboard_diet');
  assert.equal(skipper('skip').intent, 'onboard_reminders');
  const end = skipper('skip');
  assert.equal(end.intent, 'onboard_done');
  assert.equal(end.state.profile.body, undefined);
  assert.equal(skipper('calories').intent, 'onboard_body'); // can add numbers later
  assert.equal(skipper('160 cm, 55 kg, 30').intent, 'body_saved');
  assert.equal(skipper('meals').intent, 'onboard_style'); // first meals: what food do you like?
  assert.equal(skipper('6').intent, 'meals'); // then the menu, no diet question again
});

test('body numbers never reach the public live feed', async () => {
  const config = { ...configFromEnv({}), personHashSecret: 'x', linqWebhookSecret: 'whsec_' + Buffer.from('k'.repeat(32)).toString('base64') };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl: async () => ({ ok: true }), now: () => NOW });
  let n = 0;
  const send = async (text) => {
    n += 1;
    const body = JSON.stringify({ event_type: 'message.received', event_id: `e${n}`, data: { chat: { id: 'c1', is_group: false }, id: `m${n}`, direction: 'inbound', sender_handle: { handle: '+15550001111', is_me: false }, parts: [{ type: 'text', value: text }] } });
    const ts = Math.floor(NOW.getTime() / 1000);
    const headers = { 'webhook-id': `w${n}`, 'webhook-timestamp': String(ts), 'webhook-signature': signWebhook({ id: `w${n}`, ts, rawBody: body, secret: config.linqWebhookSecret }) };
    const r = await app.linqWebhook(Buffer.from(body), headers);
    await r.work;
  };
  for (const t of ['goals', '2', '2', '3', '170 cm, 70 kg, 28']) await send(t);
  const feed = JSON.stringify(store.lastTurns(10));
  assert.doesNotMatch(feed, /170|70 kg|calories/);
  assert.match(feed, /\[private: body info\]/);
});

test('pace, goal weight and your own calorie goal', async () => {
  const { computeTargets, parsePace, parseCustomKcal } = await import('../src/body.js');
  const base = { heightCm: 168, weightKg: 68, age: 25, days: 3, goal: 'fat_loss', goalKg: 62 };
  const [g, s, f] = ['gentle', 'steady', 'faster'].map((pace) => computeTargets({ ...base, pace }));
  assert.ok(g.kcal > s.kcal && s.kcal > f.kcal);
  assert.equal(s.weeks, 15);
  assert.ok(f.kcal >= f.maintain * 0.75 - 25); // never more than 25% under
  const small = computeTargets({ heightCm: 152, weightKg: 52, age: 45, days: 1, goal: 'fat_loss', pace: 'faster' });
  assert.equal(small.kcal, 1200); // safety floor
  assert.match(small.note, /I kept it at 1,200/);
  assert.ok(computeTargets({ ...base, goal: 'muscle', pace: 'faster' }).kcal > computeTargets({ ...base, goal: 'muscle', pace: 'gentle' }).kcal);
  assert.deepEqual(parsePace('2, lose 2 kg'), { amountKg: 2, relative: true, pace: 'steady' });
  assert.equal(parseCustomKcal('set calories to 1,800'), 1800);
  assert.equal(parseCustomKcal('calories update'), null);

  const say = chat();
  say('goals'); say('1'); say('2'); say('3');
  assert.equal(say('168 cm, 68 kg, 25').intent, 'onboard_pace');
  const saved = say('2, goal 62 kg');
  assert.match(saved.text, /steady pace/);
  assert.match(saved.text, /62 kg in roughly 15 weeks/);
  const goalTooLow = chat(); goalTooLow('goals'); goalTooLow('1'); goalTooLow('2'); goalTooLow('3'); goalTooLow('168 cm, 68 kg, 25');
  assert.match(goalTooLow('2, goal 45 kg').text, /under a healthy weight/);
  assert.match(say('my calories 1000').text, /can't set it below 1,200/);
  const mine = say('my calories 1600');
  assert.match(mine.text, /About 1,600 calories/);
  assert.match(mine.text, /CALORIES AUTO/);
  assert.match(say('calories auto').text, /About 1,800 calories/);
  assert.match(say('faster').text, /faster pace/);
});
