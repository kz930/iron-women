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

test('cook from what you have: 3 ideas, fewest missing items first, then the steps', () => {
  const say = chat();
  const r = say('I have chicken, rice and spinach');
  assert.equal(r.intent, 'fridge');
  assert.match(r.text, /1️⃣ [\s\S]*2️⃣ [\s\S]*3️⃣ [\s\S]*Reply 1, 2 or 3/);
  const counts = r.state.food.ideas.map((i) => i.missing.length);
  assert.deepEqual(counts, [...counts].sort((a, b) => a - b));
  const pick = say('1');
  assert.equal(pick.intent, 'fridge_pick');
  assert.match(pick.text, /Steps:\n1\./);
});

test('food words never steal a workout request, and workout words never become recipes', () => {
  const say = chat();
  assert.equal(say('I have 30 minutes at home and want to work my legs').intent, 'plan');
  assert.equal(say('45 min gym, chest and shoulders').intent, 'plan');
  assert.equal(say('eggs and spinach').intent, 'fridge');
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

test('a non-Nebius AI key does not run the fridge feature; a broken AI never breaks the reply', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, body: JSON.parse(opts.body) });
    return { ok: true, json: async () => ({ choices: [{ message: { content: '🍳 Kimchi tofu bowl\n⏱ 15 min · about 20 g protein' } }] }) };
  };
  const config = { ...configFromEnv({}), personHashSecret: 'x', llmApiKey: 'k', llmBaseUrl: 'https://ai.example/v1', llmModel: 'm' };
  const app = createApp({ config, store: new Store(null), fetchImpl, now: () => NOW });
  // The fridge feature runs only on Nebius; another AI key leaves the built-in ideas in place.
  const r = await app.brain({ text: 'I have kimchi, tofu and apples', session: 'ai' });
  assert.equal(r.body.intent, 'fridge');
  assert.equal(calls.length, 0);
  assert.match(r.body.replies[0], /1️⃣/);

  const broken = createApp({ config, store: new Store(null), fetchImpl: async () => { throw new Error('down'); }, now: () => NOW });
  const fb = await broken.brain({ text: 'I have kimchi, tofu and apples', session: 'ai' });
  assert.match(fb.body.replies[0], /^🧊 /); // built-in ideas still answer
});

test('any food you say you do not eat is remembered, even ones not in the recipe list or misspelled', () => {
  const say = chat({ goal: 'health' });
  const r = say('no carrots, no cillantro');
  assert.equal(r.intent, 'diet');
  assert.match(r.text, /no carrots, no cilantro/);
  assert.match(r.text, /None of my recipes use cilantro/);
  assert.match(say('no okra').text, /no okra/); // unknown food: trust the user
  assert.match(say("I don't like onions").text, /no onion/);
  assert.equal(say('I hate burpees').intent, 'moves'); // not food: a move preference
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
  assert.equal(view.dayMeals.length, 7);
  assert.deepEqual(view.dayMeals.slice(0, 3).map((d) => d.label), ['Today', 'Tomorrow', 'Day 3']);
  assert.ok(view.dayMeals.every((d) => d.items.every((r) => r.alt && r.alt.id !== r.id)), 'every meal of the week has a second choice');
  assert.match(view.dayMeals[6].date, /^\d{4}-\d{2}-\d{2}$/);

  // The grocery list follows her picks: choice 2 for day 3's dinner brings its ingredients in.
  const d3 = view.dayMeals[2].items.find((r) => r.meal === 'dinner');
  const keysOf = (v) => v.grocery.sections.flatMap((s) => s.items.map((i) => i.key));
  const withPick = app.mealView(id, '3', { picks: '2-dinner' });
  const altOnly = d3.alt.ingredients.length && keysOf(withPick).join() !== keysOf(view).join();
  assert.ok(altOnly, 'picking choice 2 changes the list');
  // From day 2 on, 1 day: only that day's meals.
  assert.deepEqual(app.mealView(id, '1', { from: 1 }).grocery.schedule[0].meals.length, 4);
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
  assert.doesNotMatch(ready.text.split('Or cook something new')[0], /broccoli/);
  assert.match(ready.text, /Or cook something new:\n1️⃣/);
  say('i have beef, rice and garlic');
  const no = say("i don't have brocolli"); // misspelled on purpose
  assert.match(no.text, /Got it, no broccoli 👍 Here are ideas without it/);
  assert.ok(no.state.food.ideas.every((i) => !i.missing.includes('broccoli')));
  assert.equal(say('I had beef stew, rice, salad').intent, 'eatlog');
});

test('meal picks are saved under her number: page, new links and messages all use them', async () => {
  const config = { ...configFromEnv({}), personHashSecret: 'x', publicBaseUrl: 'https://iron.example' };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl: async () => ({ ok: true }), now: () => NOW });
  const say = async (text) => (await app.brain({ text, session: 'pick' })).body.replies.join('\n');
  await say('skip'); await say('meals');
  const id = (await say('skip')).match(/\/m\/([A-Za-z0-9_-]{12})/)[1];
  const view = app.mealView(id);
  const today = view.dayMeals[0], dinner = today.items.find((r) => r.meal === 'dinner');
  assert.equal(app.savePick(id, { date: today.date, meal: 'dinner', choice: 2 }).status, 200);
  assert.equal(app.savePick(id, { date: 'x', meal: 'dinner', choice: 2 }).status, 400);
  // The same page, and a brand-new link, both know the pick.
  assert.ok(app.mealView(id).picks.includes(`${today.date}-dinner`));
  const msg = await say('meals');
  const id2 = msg.match(/\/m\/([A-Za-z0-9_-]{12})/)[1];
  assert.ok(app.mealView(id2).picks.includes(`${today.date}-dinner`));
  // The message shows her pick first, the other dish as the second choice.
  assert.match(msg, new RegExp(`Dinner: ${dinner.alt.name.replace(/[()&]/g, '.')}[^\\n]*\\n {3}or: ${dinner.name.replace(/[()&]/g, '.')}`));
  // Back to choice 1.
  app.savePick(id, { date: today.date, meal: 'dinner', choice: 1 });
  assert.equal(app.mealView(id).picks.length, 0);
});

test('OTHER changes only today\'s meals; tomorrow and the grocery days stay the same', async () => {
  const { handle, newState } = await import('../src/brain.js');
  const opts = { now: NOW, tz: 'America/Los_Angeles' };
  let st = { ...newState(), profile: { skipped: true }, food: { avoid: {}, shift: 0, styles: [] } };
  let r = handle(st, 'meals', opts);
  const todayBefore = r.replies[0];
  const tomorrowBefore = handle(r.state, 'meals tomorrow', opts).replies[0];
  r = handle(r.state, 'other', opts);
  assert.match(r.replies[0], /rest of your week stays the same/);
  const dishes = (txt) => txt.split('\n').filter((l) => /^(🌅|🥗|🍲|🍎)/.test(l)).map((l) => l.replace(/ \(.*/, ''));
  const after = dishes(r.replies[0]), before = dishes(todayBefore), tmr = dishes(tomorrowBefore);
  after.forEach((d, i) => { assert.notEqual(d, before[i], 'every meal changes'); assert.notEqual(d, tmr[i], 'never tomorrow\'s dish'); });
  // Nothing from the rest of this week's menu either.
  const { mealPlan, mealAlternatives, MEALS } = await import('../src/food.js');
  const seed = Math.floor(NOW.getTime() / 86400000);
  const week = new Set(Array.from({ length: 7 }, (_, i) => [mealPlan({ seed: seed + i }), mealAlternatives({ seed: seed + i })]).flat().flatMap((p) => MEALS.map((m) => p[m])));
  for (const m of ['breakfast', 'lunch', 'dinner']) assert.ok(!week.has(r.state.food.plan[m]), `${m} is new this week`); // only 8 snacks: they can repeat
  const tomorrowAfter = handle(r.state, 'meals tomorrow', opts).replies[0];
  assert.equal(tomorrowAfter, tomorrowBefore);
});

test('home page: "Try a sample workout" opens a real workout page, and DONE on it is friendly', async () => {
  const { createApp, configFromEnv } = await import('../src/app.js');
  const { Store } = await import('../src/store.js');
  const app = createApp({ config: { ...configFromEnv({}), personHashSecret: 'x' }, store: new Store(null) });
  const http = await import('node:http');
  const srv = http.createServer(app.http);
  await new Promise((r) => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}`;
  const res = await fetch(base + '/sample', { redirect: 'manual' });
  assert.equal(res.status, 302);
  const id = res.headers.get('location').split('/').pop();
  const view = await (await fetch(`${base}/api/w/${id}`)).json();
  assert.ok(view.exercises.length >= 3);
  const done = await (await fetch(`${base}/api/w/${id}/done`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json();
  assert.match(done.message, /sample/i);
  assert.match(await (await fetch(base + '/')).text(), /Try a sample workout/);
  srv.close();
});

test('one of something reads singular: "1 banana", not "1 bananas"', async () => {
  const { recipeDetail, formatRecipe, RECIPE_LIST } = await import('../src/food.js');
  const bad = [];
  for (const r of RECIPE_LIST) {
    for (const line of recipeDetail(r.id).ingredients) if (/^(1|½|⅓|¼|¾) (bananas|apples|tomatoes|carrots|potatoes|tortillas)\b/.test(line)) bad.push(`${r.id}: ${line}`);
    if (/• (1|½|⅓|¼|¾) (bananas|apples|tomatoes|carrots|potatoes|tortillas)\b/.test(formatRecipe(r))) bad.push(`${r.id}: text`);
  }
  assert.deepEqual(bad, []);
  assert.ok(recipeDetail('overnight-oats').ingredients.includes('1 banana'));
});
