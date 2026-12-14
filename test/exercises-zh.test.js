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

test('every recipe, ingredient and seasoning has Chinese for the meal page', async () => {
  const { RECIPE_LIST, INGREDIENT_LIST, recipeDetail, groceryData, mealPlan } = await import('../src/food.js');
  const { RECIPES_ZH, INGREDIENTS_ZH, STAPLES_ZH } = await import('../src/recipes-zh.js');
  for (const r of RECIPE_LIST) {
    assert.ok(RECIPES_ZH[r.id]?.name, r.id);
    assert.equal(RECIPES_ZH[r.id].steps.length, r.steps.length, r.id);
    for (const s of r.staples) assert.ok(STAPLES_ZH[s], s);
  }
  for (const k of Object.keys(INGREDIENT_LIST)) assert.ok(INGREDIENTS_ZH[k], k);
  const d = recipeDetail('egg-scramble', { zh: true });
  assert.equal(d.name, '菠菜炒蛋配吐司');
  assert.deepEqual(d.ingredients, ['鸡蛋 3', '菠菜 1大把', '全麦面包 1片']);
  for (let seed = 0; seed < 20; seed++) {
    const g = groceryData([mealPlan({ seed }), mealPlan({ seed: seed + 1 }), mealPlan({ seed: seed + 2 })], [], { zh: true });
    const text = JSON.stringify([g.sections.map((x) => [x.name, x.items.map((i) => [i.label, i.amount])]), g.staples, g.tip]);
    assert.doesNotMatch(text, /[a-z]{3,}/, `English left in grocery list: ${text.match(/[a-z]{3,}/)?.[0]}`);
  }
});

test('meal messages use the same Chinese dish names as the meal page', async () => {
  const { withChineseMoveNames } = await import('../src/understand.js');
  assert.match(withChineseMoveNames('🌅 Breakfast: Spinach egg scramble on toast (~340 cal)\n   or: Tofu veggie scramble on toast'), /菠菜炒蛋配吐司[\s\S]*豆腐碎炒蔬菜配吐司/);
});
