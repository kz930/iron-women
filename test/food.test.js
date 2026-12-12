import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/brain.js';
import { parsePantry, recipesFromPantry, mealPlan, groceryList, parseDiet, addAmounts } from '../src/food.js';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';

const NOW = new Date('2026-12-12T20:00:00Z');
function chat(profile = { goal: 'muscle', experience: 'some', days: 3 }, { styleAsked = true } = {}) {
  let state = { level: 2, streak: 0, total: 0, profile, ...(styleAsked ? { food: { avoid: {}, shift: 0, styles: [] } } : {}) };
  return (text) => { const r = handle(state, text, { now: NOW }); state = r.state; return { ...r, text: r.replies.join('\n') }; };
}

test('cook from what you have: picks a recipe that uses your food and swaps in your vegetables', () => {
  const say = chat();
  const r = say('I have chicken, rice and spinach');
  assert.equal(r.intent, 'pantry');
  assert.match(r.text, /Chicken, rice & broccoli bowl \(with your spinach\)/);
  assert.match(r.text, /You have: chicken breast, rice, spinach/);
  assert.match(r.text, /spinach \(instead of broccoli\)/);
  assert.doesNotMatch(r.text, /You'd also need/);
  assert.match(r.text, /Steps:\n1\./);
  const more = say('other');
  assert.equal(more.intent, 'pantry_more');
  assert.notEqual(more.text.split('\n')[0], r.text.split('\n')[0]);
});

test('food words never steal a workout request, and workout words never become recipes', () => {
  const say = chat();
  assert.equal(say('I have 30 minutes at home and want to work my legs').intent, 'plan');
  assert.equal(say('45 min gym, chest and shoulders').intent, 'plan');
  assert.equal(say('eggs and spinach').intent, 'pantry');
  assert.equal(say('what can I cook?').intent, 'pantry_ask');
  assert.deepEqual(parsePantry('sweet potato and cottage cheese'), ['cottage', 'sweet_potato']);
});

test('meals for the day match the goal; recipe and grocery list follow the same plan', () => {
  const say = chat({ goal: 'muscle' });
  const m = say('what should I eat today');
  assert.equal(m.intent, 'meals');
  assert.match(m.text, /🎯 Build muscle/);
  for (const line of m.text.split('\n').filter((l) => /^(🌅|🥗|🍲)/.test(l))) {
    assert.ok(Number(line.match(/(\d+) g protein/)[1]) >= 20, line); // muscle goal: protein-forward meals
  }
  const dinnerName = m.text.match(/🍲 Dinner: (.+) \(/)[1];
  const d = say('dinner');
  assert.equal(d.intent, 'recipe');
  assert.match(d.text, new RegExp(dinnerName.replace(/[()&]/g, '.')));
  const g = say('grocery list');
  assert.equal(g.intent, 'grocery');
  assert.match(g.text, /PRODUCE|PROTEIN & DAIRY/);
  assert.match(g.text, /☐ /);
  const other = say('other');
  assert.equal(other.intent, 'meals');
  assert.notEqual(other.text, m.text);
});

test('vegetarian and "no fish" are respected everywhere', () => {
  assert.deepEqual(parseDiet('i am allergic to eggs'), { diet: null, items: ['eggs'], other: [] });
  const say = chat({ goal: 'health' });
  assert.equal(say("I'm vegetarian").intent, 'diet');
  for (let i = 0; i < 6; i++) {
    const m = say(i ? 'other' : 'meals');
    assert.doesNotMatch(m.text, /chicken|turkey|salmon|tuna|shrimp/i);
  }
  assert.doesNotMatch(groceryList(mealPlan({ goal: 'muscle', seed: 3, avoid: { diet: 'vegan' } })), /\beggs?\b|yogurt|cheese|chicken|shrimp/i);
  assert.ok(recipesFromPantry(['chicken', 'rice'], { avoid: { diet: 'vegetarian' } }).every((m) => !/chicken/i.test(m.recipe.name)));
});

test('unusual ingredients ask the AI for a custom recipe, and fall back safely when it fails', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, body: JSON.parse(opts.body) });
    return { ok: true, json: async () => ({ choices: [{ message: { content: '🍳 Kimchi tofu bowl\n⏱ 15 min · about 20 g protein' } }] }) };
  };
  const config = { ...configFromEnv({}), personHashSecret: 'x', llmApiKey: 'k', llmBaseUrl: 'https://ai.example/v1', llmModel: 'm' };
  const app = createApp({ config, store: new Store(null), fetchImpl, now: () => NOW });
  const r = await app.brain({ text: 'I have kimchi, tofu and apples', session: 'ai' });
  assert.equal(r.body.intent, 'pantry_ai');
  assert.match(r.body.replies[0], /Kimchi tofu bowl/);
  assert.equal(calls.length, 1);
  assert.match(calls[0].body.messages[0].content, /ONE simple, healthy recipe/);

  const broken = createApp({ config, store: new Store(null), fetchImpl: async () => { throw new Error('down'); }, now: () => NOW });
  const fb = await broken.brain({ text: 'I have kimchi, tofu and apples', session: 'ai' });
  assert.match(fb.body.replies[0], /^🍳 /); // built-in recipe still answers
});

test('any food you say you do not eat is remembered, even ones not in the recipe list or misspelled', () => {
  const say = chat({ goal: 'health' });
  const r = say('no carrots, no cillantro');
  assert.equal(r.intent, 'diet');
  assert.match(r.text, /no carrots, no cilantro/);
  assert.match(r.text, /None of my recipes use cilantro/);
  assert.match(say('no okra').text, /no okra/); // unknown food: trust the user
  assert.match(say("I don't like onions").text, /no onion/);
  assert.equal(say('I hate burpees').intent, 'unknown'); // not food
  assert.equal(say('no problem').intent, 'unknown');
  assert.equal(say('no equipment, 20 min').intent, 'plan');
  for (let i = 0; i < 5; i++) {
    const m = say(i ? 'other' : 'meals');
    for (const meal of ['dinner', 'lunch']) assert.doesNotMatch(say(meal).text, /carrot|onion/i);
    say('meals');
  }
  assert.match(say('reset food').text, /Cleared/);
  assert.deepEqual(parseDiet('no soy and no sesame').other, ['soy', 'sesame']);
});

test('grocery list adds amounts up instead of listing "½ cup + ½ cup"', () => {
  assert.equal(addAmounts(['½ cup', '½ cup']), '1 cup');
  assert.equal(addAmounts(['1 cup', '1 cup']), '2 cups');
  assert.equal(addAmounts(['2 slices', '1 slice']), '3 slices');
  assert.equal(addAmounts(['1 can', '½ can']), '1½ cans');
  assert.equal(addAmounts(['1 big handful', '1 handful']), '2 handfuls');
  const list = groceryList(mealPlan({ goal: 'muscle', seed: 20434 }));
  assert.doesNotMatch(list, / \+ /);
  assert.match(list, /☐ [a-zA-Z -]+(\([a-z ]+\))?: \S/);
});

test('grocery list covers 3 days by default, a different menu each day; today or a week on request', () => {
  const say = chat({ goal: 'muscle' });
  say('meals');
  const three = say('grocery list');
  assert.match(three.text, /Grocery list for 3 days/);
  assert.match(three.text, /Day 1: [\s\S]*Day 2: [\s\S]*Day 3: /);
  assert.match(say('grocery today').text, /today's meals/);
  assert.match(say('grocery week').text, /Grocery list for 7 days[\s\S]*Day 7: /);
  assert.match(say('grocery 5').text, /Grocery list for 5 days/);
  assert.equal(addAmounts(['2 tbsp', '2 tbsp', '2 tbsp', '2 tbsp']), '½ cup');
  assert.equal(addAmounts(['1 cup', '2 tbsp']), '1 cup + 2 tbsp');
});

test('meals and grocery send a short message with a page link; the page has recipes and a checkable list', async () => {
  const config = { ...configFromEnv({}), personHashSecret: 'x', publicBaseUrl: 'https://iron.example' };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl: async () => ({ ok: true }), now: () => NOW });
  const say = async (text) => (await app.brain({ text, session: 'page' })).body.replies.join('\n');
  await say('skip');
  await say('meals'); // first time asks the food style
  const meals = await say('skip');
  const id = meals.match(/https:\/\/iron\.example\/m\/([A-Za-z0-9_-]{12})/)[1];
  assert.doesNotMatch(meals, /Reply BREAKFAST/);
  assert.match(meals, /📊 Total/);

  const view = app.mealView(id);
  assert.equal(view.dayMeals.length, 2);
  assert.deepEqual(view.dayMeals.map((d) => d.label), ['Today', 'Tomorrow']);
  const first = view.dayMeals[0].items[0];
  assert.ok(first.steps.length >= 3 && first.ingredients.length >= 1 && first.kcal > 0);
  assert.equal(view.grocery.days, 3);
  assert.equal(app.mealView(id, '7').grocery.days, 7);
  assert.ok(view.grocery.sections.every((s) => s.items.every((i) => i.key && i.amount)));

  const g = await say('grocery week');
  assert.match(g, /grocery list for 7 days is ready: \d+ items/);
  assert.match(g, /\/m\/[A-Za-z0-9_-]{12}\?tab=grocery&days=7/);

  await say('hide calories');
  const hiddenId = (await say('meals')).match(/\/m\/([A-Za-z0-9_-]{12})/)[1];
  const hidden = app.mealView(hiddenId);
  assert.equal(hidden.hide, true);
  assert.equal(hidden.targets, null);
  assert.equal(hidden.dayMeals[0].items[0].kcal, null);
  assert.equal(app.mealView('nope'), null);
  assert.equal(app.mealView('AAAAAAAAAAAA'), null);
});

test('a week of meals: different every day, leaning to the food styles they like', async () => {
  const { mealPlan, plansForDays, recipeById, parseStyles } = await import('../src/food.js');
  assert.deepEqual(parseStyles('1 3'), ['asian', 'mediterranean']);
  assert.deepEqual(parseStyles('i love chinese and indian food'), ['asian', 'indian']);
  assert.deepEqual(parseStyles('6'), []);
  const week = (styles, avoid = {}) => plansForDays({ today: mealPlan({ goal: 'health', seed: 50, styles, avoid }), goal: 'health', seed: 50, styles, avoid, days: 7 });
  const any = week([]);
  for (const meal of ['lunch', 'dinner']) assert.ok(new Set(any.map((p) => p[meal])).size >= 6, `${meal} varies`);
  for (let i = 1; i < 7; i += 1) assert.notEqual(any[i].dinner, any[i - 1].dinner);
  const asian = week(['asian']).map((p) => recipeById(p.dinner));
  assert.ok(asian.filter((r) => r.style.includes('asian')).length >= 4);
  const veg = week([], { diet: 'vegetarian', items: [] });
  assert.ok(veg.every((p) => Object.values(p).every((id) => !/chicken|salmon|beef|turkey|shrimp|tuna/i.test(recipeById(id).name))));
  const first = chat({ goal: 'muscle' }, { styleAsked: false });
  const ask = first('meals'); // first time: asks what food they like, then shows the menu
  assert.equal(ask.intent, 'onboard_style');
  const menu = first('1 4');
  assert.equal(menu.intent, 'meals');
  assert.match(menu.text, /Chinese \/ Asian, Indian[\s\S]*Today's meals/);
  assert.equal(first('meals').intent, 'meals'); // never asked twice
  const own = chat({ goal: 'health' }, { styleAsked: false });
  own('meals');
  assert.equal(own('7').intent, 'onboard_retry'); // "type it"
  const fr = own('french food');
  assert.equal(fr.intent, 'meals');
  assert.match(fr.text, /French, nice[\s\S]*don't have French recipes yet[\s\S]*Today's meals/);
  assert.deepEqual(parseStyles('thai and lebanese'), ['asian', 'mediterranean']);
  const say = chat({ goal: 'muscle' });
  assert.equal(say('I like mexican food').intent, 'food_style');
  assert.equal(say('food style').intent, 'onboard_style');
  assert.match(say('4').text, /Indian/);
});

test('SETTINGS shows every choice; reply a number to change it', () => {
  const say = chat({ goal: 'fat_loss', experience: 'some', days: 3 });
  say('vegetarian');
  say('I like indian food');
  const st = say('settings');
  assert.equal(st.intent, 'settings');
  assert.match(st.text, /1️⃣ Goal: Lose fat · 3 days a week/);
  assert.match(st.text, /3️⃣ Food needs: vegetarian/);
  assert.match(st.text, /4️⃣ Food style: Indian/);
  assert.match(st.text, /5️⃣ Daily check-ins: off/);
  assert.equal(say('4').intent, 'onboard_style');
  assert.match(say('2').text, /Mexican/);
  say('settings');
  assert.equal(say('3').intent, 'onboard_diet');
  assert.match(say('vegan').text, /Saved ✅ Food needs: vegan/);
  say('settings');
  say('5');
  assert.match(say('1').text, /Check-ins on: ☀️ 8:00 am/);
  say('settings');
  assert.equal(say('6').intent, 'numbers_off');
  say('settings');
  assert.equal(say('1').intent, 'onboard_goal');
  assert.equal(say('3').intent, 'onboard_experience'); // a number later is a normal answer again
});

test('food that is already cooked gets a plate, and "I don\'t have X" changes the recipe', () => {
  const say = chat({ goal: 'fat_loss', experience: 'some', days: 3 });
  const ready = say('i have beef stew, rice, and salad');
  assert.equal(ready.intent, 'pantry_ready');
  assert.match(ready.text, /already have a meal ready! Beef stew \+ rice \+ side salad/);
  assert.match(ready.text, /About 750 calories/);
  assert.doesNotMatch(ready.text, /broccoli/);
  say('i have beef, rice and garlic');
  const no = say("i don't have brocolli"); // misspelled on purpose
  assert.match(no.text, /Got it, no broccoli 👍 Try this instead/);
  assert.doesNotMatch(no.text.split('Steps:')[0], /• .*broccoli/);
  assert.equal(say('I had beef stew, rice, salad').intent, 'eatlog');
});
