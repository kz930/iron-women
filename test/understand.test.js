import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldUnderstand, couldUnderstand, parseRoute } from '../src/understand.js';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';

test('only everyday sentences go to the model; commands, numbers and setup answers do not', () => {
  assert.equal(shouldUnderstand('It is dessert. Not any meals.', {}), true);
  assert.equal(shouldUnderstand('这是甜点', {}), true);
  assert.equal(shouldUnderstand('workout 6pm', {}), false);
  assert.equal(shouldUnderstand('2', {}), false);
  assert.equal(shouldUnderstand('I want to lose fat please', { onboarding: 'goal' }), false);
  assert.equal(shouldUnderstand('[photo]', {}), false);
});

test('the route keeps at most 2 commands and falls back on bad JSON', () => {
  assert.deepEqual(parseRoute('{"commands":["it was dessert"]}'), { commands: ['it was dessert'] });
  assert.deepEqual(parseRoute('ok {"commands":["a","b","c"]}'), { commands: ['a', 'b'] });
  assert.deepEqual(parseRoute('{"chat":true}'), { chat: true });
  assert.equal(parseRoute('no json here'), null);
  assert.equal(parseRoute('{"commands":[]}'), null);
});

function appWith(routeFor) {
  const config = { ...configFromEnv({ NEBIUS_API_KEY: 'k', NEBIUS_MODEL_ID: 'm' }), personHashSecret: 'x' };
  const fetchImpl = async (url, opts) => {
    const body = JSON.parse(opts.body);
    const sys = body.messages[0].content;
    const content = /route text messages/.test(sys) ? routeFor(body.messages.at(-1).content.split('Her new message: ').pop()) : 'Coach answer.';
    return { ok: true, json: async () => ({ choices: [{ message: { content } }], model: body.model }) };
  };
  return createApp({ config, store: new Store(null), fetchImpl, now: () => new Date('2026-12-13T05:00:00Z') });
}

test('a natural sentence runs the command the model picked', async () => {
  const app = appWith((t) => (/dessert/i.test(t) ? '{"commands":["it was dessert"]}' : /sleep/.test(t) ? '{"commands":["sleep, jog tomorrow","workout 7am"]}' : /burrito/.test(t) ? '{"commands":["I had a chicken burrito and a latte for lunch"]}' : '{"chat":true}'));
  await app.brain({ text: 'skip', session: 's1' });
  const r = await app.brain({ text: 'I had a chicken burrito and a latte', session: 's1' });
  assert.match(r.body.intent, /eatlog/);
  const d = await app.brain({ text: 'It is dessert. Not any meals.', session: 's1' });
  assert.equal(d.body.intent, 'eatlog_relabel');
  const z = await app.brain({ text: 'I want to sleep now, maybe jog tomorrow, remind me at 7', session: 's1' });
  assert.equal(z.body.intent, 'later+reminders');
  assert.match(z.body.replies.join('\n'), /Sleep well[\s\S]*7:00 am/);
  const c = await app.brain({ text: 'is it bad to work out on my period?', session: 's1' });
  assert.equal(c.body.intent, 'chat');
});

test('a command the rules do not know falls back to her own words', async () => {
  const app = appWith(() => '{"commands":["purple banana dance"]}');
  await app.brain({ text: 'skip', session: 's2' });
  const r = await app.brain({ text: 'I had a chicken burrito for lunch today', session: 's2' });
  assert.match(r.body.intent, /eatlog/);
});

test('a minute count the model made up is refused', async () => {
  const { keepHerNumbers } = await import('../src/understand.js');
  assert.equal(keepHerNumbers({ commands: ['30 min at home legs'] }, '我有20分钟 在家 想练腿'), null);
  assert.deepEqual(keepHerNumbers({ commands: ['20 min at home legs'] }, '我有20分钟 在家 想练腿'), { commands: ['20 min at home legs'] });
  assert.deepEqual(keepHerNumbers({ commands: ['workout 7am'] }, '明天早上7点提醒我跑步'), { commands: ['workout 7am'] });
});

test('daily check-ins go out in Chinese for someone who writes Chinese', async () => {
  const config = { ...configFromEnv({ NEBIUS_API_KEY: 'k', NEBIUS_MODEL_ID: 'm' }), personHashSecret: 'x' };
  const fetchImpl = async (url, opts) => {
    const b = JSON.parse(opts.body);
    const keep = (m) => ' ' + (m.match(/⟦[LC]\d+⟧/g) ?? []).join(' '); // a good translator keeps the markers
    const content = /Simplified Chinese/.test(b.messages[0].content)
      ? JSON.stringify({ messages: JSON.parse(b.messages[1].content).messages.map((m) => '该运动啦 💪' + keep(m)) }) : '{"chat":true}';
    return { ok: true, json: async () => ({ choices: [{ message: { content } }] }) };
  };
  const store = new Store(null);
  const at = new Date('2026-12-13T18:05:00Z'); // 10:05 Pacific
  const app = createApp({ config, store, fetchImpl, now: () => at });
  store.setChat('linq:c1', { lang: 'zh', lastSeen: '2026-12-13', reminders: { on: true, workout: 600, tz: 'America/Los_Angeles' }, days: {} });
  const sent = await app.runSchedule();
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /^该运动啦 💪/);
  store.setChat('linq:c2', { lang: 'en', lastSeen: '2026-12-13', reminders: { on: true, workout: 600, tz: 'America/Los_Angeles' }, days: {} });
  const en = await app.runSchedule();
  assert.doesNotMatch(en.find((x) => x.key === 'linq:c2').text, /该运动/);
});

test('a first Chinese hello is remembered, so START comes back in Chinese', async () => {
  const config = { ...configFromEnv({ NEBIUS_API_KEY: 'k', NEBIUS_MODEL_ID: 'm' }), personHashSecret: 'x' };
  const fetchImpl = async (url, opts) => {
    const b = JSON.parse(opts.body);
    const sys = b.messages[0].content;
    const content = /Simplified Chinese/.test(sys) ? '{"messages":["中文"]}'
      : /route text messages/.test(sys) ? '{"chat":true}' : '你好呀';
    return { ok: true, json: async () => ({ choices: [{ message: { content } }] }) };
  };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl, now: () => new Date('2026-12-13T18:05:00Z') });
  await app.brain({ text: '你好', session: 'zh1' });
  assert.equal(store.getChat('web:zh1')?.lang, 'zh');
  await app.brain({ text: 'START', session: 'zh1' });
  assert.equal(store.getChat('web:zh1').lang, 'zh');
});

test('a reminder time she never said is refused', async () => {
  const { keepHerNumbers } = await import('../src/understand.js');
  assert.equal(keepHerNumbers({ commands: ['workout 7am'] }, '明天做什么运动'), null);
  assert.equal(keepHerNumbers({ commands: ['workout 7am'] }, 'what should I do tomorrow?'), null);
  assert.deepEqual(keepHerNumbers({ commands: ['workout 7am'] }, '明天早上七点提醒我'), { commands: ['workout 7am'] });
  assert.deepEqual(keepHerNumbers({ commands: ['workout 6pm'] }, 'remind me at 6pm'), { commands: ['workout 6pm'] });
});

test('"next workout" plans from her last workout, on another body part', async () => {
  const { handle, newState } = await import('../src/brain.js');
  const opts = { now: new Date('2026-12-13T18:00:00Z'), tz: 'America/Los_Angeles' };
  let st = { ...newState(), profile: { skipped: true } };
  ({ state: st } = handle(st, '25 min dumbbells legs', opts));
  const r = handle(st, 'next workout', opts);
  assert.match(r.intent, /^plan/);
  assert.equal(r.state.active.minutes, 25);
  assert.equal(r.state.active.equipment, 'dumbbells');
  assert.equal(r.state.active.focus, 'upper');
  assert.match(r.replies.join('\n'), /good next workout/);
});

test('asking what to eat goes to meals, never a workout', async () => {
  const { keepHerNumbers } = await import('../src/understand.js');
  assert.deepEqual(keepHerNumbers({ commands: ['next workout'] }, '明天吃什么'), { commands: ['meals tomorrow'] });
  assert.deepEqual(keepHerNumbers({ commands: ['next workout'] }, 'what should I eat today?'), { commands: ['meals'] });
  assert.deepEqual(keepHerNumbers({ commands: ['next workout'] }, '明天做什么运动'), { commands: ['next workout'] });
});

test('"meals tomorrow" shows tomorrow\'s menu', async () => {
  const { handle, newState } = await import('../src/brain.js');
  const opts = { now: new Date('2026-12-13T18:00:00Z'), tz: 'America/Los_Angeles' };
  let st = { ...newState(), profile: { skipped: true }, food: { avoid: {}, shift: 0, styles: [] } };
  const r = handle(st, 'meals tomorrow', opts);
  assert.equal(r.intent, 'meals_tomorrow');
  assert.match(r.replies[0], /Tomorrow's meals/);
  const today = handle(r.state, 'meals', opts);
  assert.match(today.replies[0], /Today's meals/);
  assert.notEqual(today.replies[0].split('\n')[3], r.replies[0].split('\n')[3]);
});

test('each meal offers a second choice, different from today\'s and tomorrow\'s', async () => {
  const { mealPlan, mealAlternatives, MEALS } = await import('../src/food.js');
  for (let seed = 0; seed < 30; seed++) {
    const today = mealPlan({ seed }), tomorrow = mealPlan({ seed: seed + 1 }), alt = mealAlternatives({ seed });
    for (const m of MEALS) {
      assert.ok(alt[m], `${m} has a second choice`);
      assert.notEqual(alt[m], today[m]);
      assert.notEqual(alt[m], tomorrow[m]);
    }
  }
  const { handle, newState } = await import('../src/brain.js');
  const st = { ...newState(), profile: { skipped: true }, food: { avoid: {}, shift: 0, styles: [] } };
  const r = handle(st, 'meals', { now: new Date('2026-12-13T18:00:00Z'), tz: 'America/Los_Angeles' });
  assert.equal((r.replies[0].match(/^ {3}or: /gm) ?? []).length, 4);
});

test('asking about tomorrow, then answering the cuisine question, shows tomorrow', async () => {
  const { handle, newState } = await import('../src/brain.js');
  const opts = { now: new Date('2026-12-13T18:00:00Z'), tz: 'America/Los_Angeles' };
  let st = { ...newState(), profile: { skipped: true } };
  const q = handle(st, 'meals tomorrow', opts);
  assert.equal(q.intent, 'onboard_style');
  const a = handle(q.state, '都行', opts);
  assert.match(a.replies.join('\n'), /Tomorrow's meals/);
});

test('her language is a setting: first message sets it, only 中文 / English change it', async () => {
  const { detectLang, langCommand } = await import('../src/understand.js');
  assert.equal(detectLang('你好', undefined), 'zh');
  assert.equal(detectLang('hi', undefined), 'en');
  assert.equal(detectLang('meals', 'zh'), 'zh'); // no more guessing after the first message
  assert.equal(detectLang('明天吃什么', 'en'), 'en');
  assert.equal(langCommand('中文'), 'zh');
  assert.equal(langCommand('English'), 'en');
  assert.equal(langCommand('英文。'), 'en');
  assert.equal(langCommand('english breakfast tea'), null);

  const config = { ...configFromEnv({}), personHashSecret: 'x' };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl: async () => ({ ok: false }), now: () => new Date('2026-12-13T18:00:00Z') });
  const r = await app.brain({ text: '中文', session: 'lang1' });
  assert.equal(r.body.intent, 'language');
  assert.equal(store.getChat('web:lang1').lang, 'zh');
  await app.brain({ text: 'meals', session: 'lang1' });
  assert.equal(store.getChat('web:lang1').lang, 'zh');
  await app.brain({ text: 'English', session: 'lang1' });
  assert.equal(store.getChat('web:lang1').lang, 'en');
});

test('a meal word during the cuisine question shows food, not "no Dinner recipes yet"', async () => {
  const { handle, newState } = await import('../src/brain.js');
  const opts = { now: new Date('2026-12-13T18:00:00Z'), tz: 'America/Los_Angeles' };
  let r = handle({ ...newState(), profile: { skipped: true } }, 'meals', opts);
  assert.match(r.replies[0], /What food do you like/i);
  r = handle(r.state, 'dinner', opts);
  assert.doesNotMatch(r.replies[0], /don't have Dinner/i);
  assert.match(r.replies[0], /a bit of everything/);
  assert.match(r.replies[0], /min|cal/);
  assert.deepEqual(r.state.food.styles, []);
});

test('everyday words: how am i doing, skipping today, Chinese setup answers', async () => {
  const { handle, newState } = await import('../src/brain.js');
  const opts = { now: new Date('2026-12-14T19:00:00Z'), tz: 'America/Los_Angeles' };
  const done = { ...newState(), profile: { skipped: true } };
  assert.equal(handle(done, 'how am i doing', opts).intent, 'stats');
  assert.equal(handle(done, 'skipping today', opts).intent, 'skip');
  let r = handle(null, 'start', opts);
  r = handle(r.state, '想减肥', opts); assert.equal(r.intent, 'onboard_experience'); assert.equal(r.state.profile.goal, 'fat_loss');
  r = handle(r.state, '刚开始', opts); assert.equal(r.intent, 'onboard_days');
  r = handle(r.state, '一周三次', opts); assert.equal(r.state.profile.days, 3);
});

test('"明天吃什么" stays tomorrow even when the model says "meals"', async () => {
  const { keepHerNumbers } = await import('../src/understand.js');
  assert.deepEqual(keepHerNumbers({ commands: ['meals'] }, '明天吃什么'), { commands: ['meals tomorrow'] });
  assert.deepEqual(keepHerNumbers({ commands: ['meals'] }, 'what should i eat tmr'), { commands: ['meals tomorrow'] });
  assert.deepEqual(keepHerNumbers({ commands: ['meals'] }, '今天吃什么'), { commands: ['meals'] });
});

test('"stop reminding me" turns every check-in off', async () => {
  const { handle, newState } = await import('../src/brain.js');
  const opts = { now: new Date('2026-12-14T19:00:00Z'), tz: 'America/Los_Angeles' };
  let r = handle({ ...newState(), profile: { skipped: true } }, 'remind me at 7am', opts);
  r = handle(r.state, 'stop reminding me', opts);
  assert.equal(r.state.reminders.on, false);
  assert.match(r.replies[0], /no more check-ins/i);
});

test('limits inside a workout request are saved and the workout leaves those moves out', async () => {
  const { handle, newState } = await import('../src/brain.js');
  const opts = { now: new Date('2026-12-14T19:00:00Z'), tz: 'America/Los_Angeles' };
  const r = handle({ ...newState(), profile: { skipped: true } }, '20 min at home, no jumping, bad knees', opts);
  assert.equal(r.intent, 'plan');
  assert.deepEqual([...r.state.moves.avoid].sort(), ['jumping', 'knees']);
  const names = r.state.active.exercises.map((e) => e.name).join(' | ');
  assert.doesNotMatch(names, /squat|lunge|step-up|wall sit|jumping jacks|high knees/i);
  assert.match(r.replies[0], /Fits you: .*knees/i);
});

test('the model dropping "bad knees" from a workout request does not lose it', async () => {
  const { keepHerLimits } = await import('../src/understand.js');
  assert.deepEqual(keepHerLimits({ commands: ['20 min at home'] }, '20 min at home, no jumping, bad knees'),
    { commands: ['20 min at home, bad knees, no jumping'] });
  assert.deepEqual(keepHerLimits({ commands: ['20 min at home', 'bad knees'] }, '20 min at home, bad knees'),
    { commands: ['20 min at home', 'bad knees'] });
  assert.deepEqual(keepHerLimits({ commands: ['meals'] }, 'what should i eat'), { commands: ['meals'] });
});

test('limits in a workout request count even while a setup question is open', async () => {
  const { handle } = await import('../src/brain.js');
  const opts = { now: new Date('2026-12-14T19:00:00Z'), tz: 'America/Los_Angeles' };
  let r = handle(null, 'start', opts);
  for (const x of ['4', '2', '3', 'skip']) r = handle(r.state, x, opts); // skipped height and weight: now on the next question
  r = handle(r.state, '20 min at home legs, bad knees, no jumping', opts);
  assert.equal(r.intent, 'plan');
  assert.doesNotMatch(r.state.active.exercises.map((e) => e.name).join(' | '), /squat|lunge|step-up|wall sit|jumping jacks|high knees/i);
});

test('short words the rules know skip the model: hello, stretch, warm-up, cool-down', () => {
  for (const t of ['你好', '拉伸', '拉伸！', '瑜伽', '热身', '放松', 'stretch', 'warm up']) assert.equal(shouldUnderstand(t, null), false, t);
  assert.equal(shouldUnderstand('我想拉伸一下 腿好酸', null), true);
});

test('translation: links are hidden from the model and put back, so a changed link cannot break it', async () => {
  const { toChinese } = await import('../src/understand.js');
  let sent = '';
  const fetchImpl = async (url, opts) => {
    sent = JSON.parse(opts.body).messages[1].content;
    const msgs = JSON.parse(sent).messages.map((m) => '中文 ' + m.replace('Timer', '计时器'));
    return new Response(JSON.stringify({ model: 'm', choices: [{ message: { content: JSON.stringify({ messages: msgs }) } }] }), { status: 200 });
  };
  const out = await toChinese({ fetchImpl, baseUrl: 'https://x/v1', apiKey: 'k', model: 'm', replies: ['Timer: https://iron.example/w/abc_1'] });
  assert.doesNotMatch(sent, /iron\.example/);
  assert.equal(out[0], '中文 计时器: https://iron.example/w/abc_1');
});

test('translation keeps commands: none dropped, none made up', async () => {
  const { toChinese } = await import('../src/understand.js');
  const reply = (fn) => async (url, opts) => {
    const msgs = JSON.parse(JSON.parse(opts.body).messages[1].content).messages;
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ messages: msgs.map(fn) }) } }] }), { status: 200 });
  };
  const en = ['Got it 💪 Text NO WORKOUT REMINDER to stop, or STRETCH for an easy day.'];
  let sent = '';
  const good = await toChinese({ fetchImpl: reply((m) => { sent = m; return m.replace('Got it', '收到').replace(' to stop, or ', ' 停止提醒，或 ').replace(' for an easy day.', ' 轻松一天。'); }), baseUrl: 'https://x/v1', apiKey: 'k', model: 'm', replies: en });
  assert.doesNotMatch(sent, /NO WORKOUT|STRETCH/, 'commands are hidden from the model');
  assert.equal(good[0], '收到 💪 Text NO WORKOUT REMINDER 停止提醒，或 STRETCH 轻松一天。');
  const madeUp = await toChinese({ fetchImpl: reply((m) => m + ' 回复 STOP 停止'), baseUrl: 'https://x/v1', apiKey: 'k', model: 'm', replies: en });
  assert.equal(madeUp, null, 'an added STOP sends the English instead');
  const dropped = await toChinese({ fetchImpl: reply(() => '收到'), baseUrl: 'https://x/v1', apiKey: 'k', model: 'm', replies: en });
  assert.equal(dropped, null);
});

test('during the height/weight question, a message with no numbers can reach the model', () => {
  assert.equal(couldUnderstand('can I do this workout if I am pregnant?', { onboarding: 'body' }), true);
  assert.equal(couldUnderstand('165 cm, 60 kg, 25', { onboarding: 'body' }), false);
  assert.equal(couldUnderstand('Thai', { onboarding: 'style' }), false);
});

test('translation: a reply that forgets the closing ]} still counts', async () => {
  const { toChinese } = await import('../src/understand.js');
  const fetchImpl = async (url, opts) => {
    const msgs = JSON.parse(JSON.parse(opts.body).messages[1].content).messages;
    const broken = JSON.stringify({ messages: msgs.map((m) => '随时发 ' + m.match(/⟦C\d+⟧/)[0]) }).replace(/\]\}$/, '}');
    return new Response(JSON.stringify({ choices: [{ message: { content: broken } }] }), { status: 200 });
  };
  const out = await toChinese({ fetchImpl, baseUrl: 'https://x/v1', apiKey: 'k', model: 'm', replies: ['Text CYCLE OFF anytime.'] });
  assert.equal(out[0], '随时发 CYCLE OFF');
});

test('strengthening requests skip the model, so they are never turned into a goal', () => {
  for (const t of ['I want to strengthen my core', '想加强膝盖', 'my knees are weak and I want them stronger']) assert.equal(shouldUnderstand(t, null), false, t);
});

test('healed, pregnancy and soreness skip the model', () => {
  for (const t of ['my knees are fine now', 'I am pregnant', 'I just had a baby', 'I am so sore from yesterday']) assert.equal(shouldUnderstand(t, null), false, t);
});

test('short Chinese joint pain goes to the rules', () => {
  for (const t of ['膝盖酸痛', '腰疼', '我肩膀不舒服']) assert.equal(shouldUnderstand(t, null), false, t);
});

test('eating safety and workout changes skip the model', () => {
  assert.equal(shouldUnderstand('should I eat 800 calories a day', null), false);
  assert.equal(shouldUnderstand('I binge ate last night', null), false);
  assert.equal(shouldUnderstand('can you make it shorter', { active: { minutes: 30 } }), false);
});

test('the model cannot add a body limit she never named', async () => {
  const { keepHerBody } = await import('../src/understand.js');
  assert.equal(keepHerBody({ commands: ['bad back'] }, "I'm lactose intolerant"), null);
  assert.deepEqual(keepHerBody({ commands: ['bad knees', '30 min at home'] }, 'my knee hurts, 30 min at home').commands, ['bad knees', '30 min at home']);
});

test('coach chat never claims a human past or being a person', async () => {
  const { honest } = await import('../src/integrations.js');
  assert.equal(honest("Never too late. I've worked with women in their 50s who loved it. What time works?"), 'Never too late. What time works?');
  assert.equal(honest("Yes, I'm a real person."), null);
});

test('the honesty filter also catches curly apostrophes', async () => {
  const { honest } = await import('../src/integrations.js');
  assert.equal(honest('Not at all. I’ve worked with women in their 50s. What time works?'), 'Not at all. What time works?');
});

test('the chat model is told about pregnancy and sore joints', async () => {
  const { aboutHer } = await import('../src/integrations.js');
  assert.equal(aboutHer({ moves: { avoid: ['pregnancy', 'jumping', 'knees'] } }), 'she is pregnant, bad knees');
  assert.equal(aboutHer({ moves: { avoid: ['burpees'] } }), null);
});

test('chat replies keep only commands that really work', async () => {
  const { realCommands } = await import('../src/realCommands.js');
  assert.equal(realCommands('RPE is effort from 1 to 10. You can text "RPE 7" after a set. Want a plan? Text "20 min at home".'), 'RPE is effort from 1 to 10. Want a plan? Text "20 min at home".');
  assert.equal(realCommands('Text DONE I will log it. Text MEALS for food.'), 'Text DONE I will log it. Text MEALS for food.');
  assert.equal(realCommands('Text LOG RPE 8 anytime.'), null);
});

test('chat replies never promise reminders that do not exist', async () => {
  const { realCommands } = await import('../src/realCommands.js');
  assert.equal(realCommands('Drink about 2 liters a day. Want a simple hydration reminder? Text "workout 7am" and I\'ll send a daily nudge. 💧'), 'Drink about 2 liters a day. 💧');
  assert.equal(realCommands('Text "workout 7am" for a daily workout reminder.'), 'Text "workout 7am" for a daily workout reminder.');
});

test('model output: UNDO only when asked, and every named meal is kept', async () => {
  const { keepHerBody } = await import('../src/understand.js');
  assert.equal(keepHerBody({ commands: ['undo'] }, 'i ate an entire bag of chips'), null);
  assert.deepEqual(keepHerBody({ commands: ['undo'] }, 'oops wrong one'), { commands: ['undo'] });
  assert.deepEqual(keepHerBody({ commands: ['I had 2 eggs and toast for breakfast', 'I had a turkey sandwich for lunch'] }, 'i had 2 eggs and toast for breakfast and a turkey sandwich for lunch and salmon for dinner').commands.at(-1), 'I had salmon for dinner');
});

test('"workout 7am" is offered only as a reminder', async () => {
  const { realCommands } = await import('../src/realCommands.js');
  assert.equal(realCommands('Try 12 hours overnight. Want a simple plan? Text "workout 7am" and I\'ll send a plan.'), 'Try 12 hours overnight.');
  assert.equal(realCommands('Rest tonight. Text "workout 7am" for a daily reminder.'), 'Rest tonight. Text "workout 7am" for a daily reminder.');
});

test('memory: the AI sees her last 3 messages; old ones, STOP, DELETE MY DATA and a crisis clear it', async () => {
  let t0 = new Date('2026-12-13T05:00:00Z');
  const seen = [];
  const config = { ...configFromEnv({ NEBIUS_API_KEY: 'k', NEBIUS_MODEL_ID: 'm' }), personHashSecret: 'x' };
  const fetchImpl = async (url, opts) => {
    const body = JSON.parse(opts.body);
    const route = /route text messages/.test(body.messages[0].content);
    if (!route) seen.push(body.messages);
    return { ok: true, json: async () => ({ choices: [{ message: { content: route ? '{"chat":true}' : 'Coach answer.' } }], model: body.model }) };
  };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl, now: () => t0 });
  const say = (text) => app.brain({ text, session: 'm1' });
  await say('skip');
  for (const q of ['why do my legs shake when i squat?', 'is that normal for beginners?', 'what about my arms?', 'and does that get better?']) await say(q);
  const last = seen.at(-1);
  assert.deepEqual(last.filter((m) => m.role === 'user').map((m) => m.content), ['why do my legs shake when i squat?', 'is that normal for beginners?', 'what about my arms?', 'and does that get better?']);
  assert.equal(last.filter((m) => m.role === 'assistant').length, 3);
  await say('thanks');
  assert.ok(!seen.at(-1).some((m) => m.content === 'why do my legs shake when i squat?')); // only the last 3
  // Older than 24 hours: gone, even without a new message.
  t0 = new Date('2026-12-14T06:00:00Z');
  await app.runSchedule();
  assert.equal(store.getChat('web:m1').recent, undefined);
  const n = seen.length;
  await say('is that normal for beginners?');
  assert.equal(seen.length, n + 1);
  assert.equal(seen.at(-1).length, 2);
  // DELETE MY DATA and STOP clear it; a crisis is never kept and clears what came before.
  await say('delete my data');
  assert.equal(store.getChat('web:m1').recent, undefined);
  await say('what helps sore arms?');
  await say("i don't want to be alive anymore");
  assert.equal(store.getChat('web:m1').recent, undefined);
  await say('what helps sore arms?');
  await say('stop');
  assert.equal(store.getChat('web:m1').recent, undefined);
});

test('memory: follow-ups are answered, earlier commands never repeat, the chat never claims a change', async () => {
  const { realCommands } = await import('../src/realCommands.js');
  assert.ok(!realCommands('Updated! I’ll remind you at 7:00 pm every day.'));
  assert.match(realCommands('Tea is great before a workout. Updated research agrees.') ?? '', /Tea is great/);
  const { EXERCISE_Q } = await import('../src/brain.js');
  for (const q of ['what about swimming?', 'is yoga ok?', 'can i still run', 'is it safe to do squats']) assert.ok(EXERCISE_Q.test(q), q);
  assert.ok(!EXERCISE_Q.test('what should i eat'));
  // The model repeats "skip" from earlier: refused, so she gets an answer.
  const app = appWith(() => '{"commands":["skip"]}');
  await app.brain({ text: 'skip', session: 'f1' });
  const r = await app.brain({ text: 'my knees hurt a bit after running, what should i do about it?', session: 'f1' });
  assert.notEqual(r.body.intent, 'skip');
});

test('memory works from the very first question', async () => {
  const seen = [];
  const config = { ...configFromEnv({ NEBIUS_API_KEY: 'k', NEBIUS_MODEL_ID: 'm' }), personHashSecret: 'x' };
  const fetchImpl = async (url, opts) => {
    const body = JSON.parse(opts.body);
    const route = /route text messages/.test(body.messages[0].content);
    if (!route) seen.push(body.messages);
    return { ok: true, json: async () => ({ choices: [{ message: { content: route ? '{"chat":true}' : 'Coach answer.' } }], model: body.model }) };
  };
  const app = createApp({ config, store: new Store(null), fetchImpl, now: () => new Date('2026-12-13T05:00:00Z') });
  await app.brain({ text: 'is creatine safe for women?', session: 'n1' });
  await app.brain({ text: 'how much should i take?', session: 'n1' });
  assert.ok(seen.at(-1).some((m) => m.content === 'is creatine safe for women?'));
  const hi = await app.brain({ text: 'hi', session: 'n1' });
  assert.equal(hi.body.intent, 'welcome'); // still a real welcome
});

test('round 15: safety is remembered, moment questions are answered, plans for tomorrow are not workouts', async () => {
  const { realCommands } = await import('../src/realCommands.js');
  assert.ok(!realCommands('Vegan dinner ideas coming up!'));
  const seen = [];
  const config = { ...configFromEnv({ NEBIUS_API_KEY: 'k', NEBIUS_MODEL_ID: 'm' }), personHashSecret: 'x' };
  let routeTo = '{"chat":true}';
  const fetchImpl = async (url, opts) => {
    const body = JSON.parse(opts.body);
    const route = /route text messages/.test(body.messages[0].content);
    if (!route) seen.push(body.messages);
    return { ok: true, json: async () => ({ choices: [{ message: { content: route ? routeTo : 'Coach answer.' } }], model: body.model }) };
  };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl, now: () => new Date('2026-12-13T05:00:00Z') });
  const say = async (text) => (await app.brain({ text, session: 'r15' })).body;
  await say('skip');
  assert.equal((await say('i fainted at the gym yesterday')).intent, 'safety_urgent');
  await say('should i keep going');
  assert.match(seen.at(-1)[0].content, /not to work out until a doctor/);
  assert.ok(seen.at(-1).some((m) => /fainted/.test(m.content)));
  routeTo = '{"commands":["meals"]}';
  assert.equal((await say('what should i eat before working out')).intent, 'chat');
  routeTo = '{"commands":["90 min at home"]}';
  assert.equal((await say("i'm going hiking for 3 hours tomorrow")).intent, 'chat');
  routeTo = '{"commands":["calories"]}';
  assert.equal((await say('what else burns fat')).intent, 'chat');
});

test('the coach keeps number ranges, and a food idea she did not eat is not logged', async () => {
  const appSnack = appWith((t) => (/dairy/.test(t) ? '{"commands":["I had a banana with peanut butter"]}' : '{"chat":true}'));
  await appSnack.brain({ text: 'skip', session: 'd1' });
  const r = await appSnack.brain({ text: 'something without dairy?', session: 'd1' });
  assert.notEqual(r.body.intent, 'eatlog');
});
