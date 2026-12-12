import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, summaryMessage } from '../src/brain.js';
import { parsePeriodStart, parseCycleLength, cyclePhase } from '../src/cycle.js';
import { PRIVATE_INTENTS } from '../src/app.js';

const NOW = new Date('2026-12-12T20:00:00Z'); // Dec 12 in Los Angeles
const TODAY = '2026-12-12';
function chat() {
  let state = { level: 3, streak: 0, total: 0, profile: { goal: 'muscle', experience: 'some', days: 3 }, food: { avoid: {}, shift: 0, styles: [] } };
  const say = (text) => { const r = handle(state, text, { now: NOW }); state = r.state; return { ...r, text: r.replies.join('\n') }; };
  say.state = () => state;
  return say;
}

test('period start dates are understood', () => {
  assert.equal(parsePeriodStart('period started', TODAY), TODAY);
  assert.equal(parsePeriodStart('got my period yesterday', TODAY), '2026-12-11');
  assert.equal(parsePeriodStart('my period started dec 3', TODAY), '2026-12-03');
  assert.equal(parsePeriodStart('period started 3 dec', TODAY), '2026-12-03');
  assert.equal(parsePeriodStart('period started 12/1', TODAY), '2026-12-01');
  assert.equal(parsePeriodStart('period started 4 days ago', TODAY), '2026-12-08');
  assert.equal(parsePeriodStart('period started dec 30', '2027-01-05'), '2026-12-30'); // last year
  assert.equal(parsePeriodStart('period started aug 1', TODAY), 'too_old');
  assert.equal(parsePeriodStart('i ran for a period of 30 min', TODAY), null);
  assert.equal(parseCycleLength('my cycle is 30 days'), 30);
  assert.equal(parseCycleLength('26-day cycle'), 26);
  assert.equal(parseCycleLength('cycle 50'), 'bad');
});

test('phases follow the cycle length', () => {
  const at = (start, len) => cyclePhase({ on: true, start, len }, TODAY).key;
  assert.equal(at('2026-12-10', 28), 'period'); // day 3
  assert.equal(at('2026-12-03', 28), 'follicular'); // day 10
  assert.equal(at('2026-11-29', 28), 'ovulation'); // day 14
  assert.equal(at('2026-11-22', 28), 'luteal'); // day 21
  assert.equal(at('2026-11-16', 28), 'premenstrual'); // day 27
  assert.equal(at('2026-11-29', 32), 'follicular'); // day 14 of 32: ovulation is about day 18
  assert.equal(cyclePhase({ on: true, start: '2026-11-16', len: 28 }, TODAY).nextIn, 2);
  assert.equal(cyclePhase({ on: false, start: '2026-12-10' }, TODAY), null);
  assert.equal(cyclePhase({ on: true, start: '2026-10-01', len: 28 }, TODAY).stale, true);
});

test('texting a period date: phase, tips and a note; workouts get lighter on period days', () => {
  const say = chat();
  const how = say('cycle');
  assert.equal(how.intent, 'cycle_info');
  assert.match(how.text, /period started Dec 3/);
  const set = say('my period started dec 10');
  assert.equal(set.intent, 'cycle_set');
  assert.match(set.text, /Cycle day 3 \(period\)[\s\S]*Iron helps[\s\S]*not medical advice/);
  const plan = say('30 minutes at home');
  assert.equal(plan.intent, 'plan_cycle');
  assert.match(plan.text, /level 2\)/); // 3 - 1 on period days
  assert.match(plan.text, /a little lighter/);
  assert.equal(say('done').intent, 'log'); // still logs like any workout
  assert.equal(say('my cycle is 32 days').intent, 'cycle_len');
  assert.equal(say.state().cycle.len, 32);
  assert.match(summaryMessage(say.state(), { now: new Date('2026-12-13T05:00:00Z') }), /Cycle day 3/);
  assert.equal(say('cycle off').intent, 'cycle_off');
  assert.deepEqual(say.state().cycle, { on: false });
  assert.equal(say('30 minutes at home').intent, 'plan');
});

test('follicular days keep the normal level and say so', () => {
  const say = chat();
  say('period started dec 3');
  const plan = say('30 minutes at home');
  assert.match(plan.text, /level 3\)/);
  assert.match(plan.text, /follicular[\s\S]*push a bit harder/);
});

test('cycle texts are private: they never show in the public live feed', () => {
  for (const intent of ['cycle_set', 'cycle_info', 'cycle_len', 'cycle_off', 'cycle_retry', 'plan_cycle']) assert.ok(PRIVATE_INTENTS.test(intent), intent);
  assert.ok(!PRIVATE_INTENTS.test('plan'));
});
