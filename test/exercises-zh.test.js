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
