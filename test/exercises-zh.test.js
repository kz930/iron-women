import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES } from '../src/exercises.js';
import { EXERCISES_ZH, FOCUS_ZH, EQUIPMENT_ZH, GOAL_ZH } from '../src/exercises-zh.js';
import { FOCUS_LABEL, EQUIPMENT_LABEL, GOALS } from '../src/brain.js';

test('every exercise has Chinese name, muscles, 3 steps and a mistake', () => {
  for (const [name, en] of Object.entries(EXERCISES)) {
    const zh = EXERCISES_ZH[name];
    assert.ok(zh, `missing Chinese for ${name}`);
    assert.ok(zh.name && zh.muscles && zh.mistake, name);
    assert.equal(zh.steps.length, en.steps.length, name);
  }
});

test('every focus, equipment and goal has a Chinese label', () => {
  for (const k of Object.keys(FOCUS_LABEL)) assert.ok(FOCUS_ZH[k], k);
  for (const k of Object.keys(EQUIPMENT_LABEL)) assert.ok(EQUIPMENT_ZH[k], k);
  for (const k of Object.keys(GOALS)) assert.ok(GOAL_ZH[k], k);
});

test('messages use the same Chinese move names as the workout page', async () => {
  const { withChineseMoveNames } = await import('../src/understand.js');
  const text = '1. Bodyweight squats: 2 rounds × 10 times\n2. Reverse snow angels: 2 rounds\n3. Dumbbell Romanian deadlifts\n4. Plank shoulder taps (each side)\n5. Plank';
  const out = withChineseMoveNames(text);
  assert.match(out, /1\. 徒手深蹲:/);
  assert.match(out, /2\. 反向雪天使:/);
  assert.match(out, /3\. 哑铃罗马尼亚硬拉/);
  assert.match(out, /4\. 平板支撑拍肩（每边）/);
  assert.match(out, /5\. 平板支撑$/);
});

test('the coach is called 钢铁女人 in Chinese', async () => {
  const { withChineseMoveNames } = await import('../src/understand.js');
  assert.equal(withChineseMoveNames("Hi! I'm your Iron Women coach"), "Hi! I'm your 钢铁女人 coach");
  assert.equal(withChineseMoveNames('https://iron-women-production.up.railway.app'), 'https://iron-women-production.up.railway.app');
});
