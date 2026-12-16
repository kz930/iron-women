import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, buildWorkout } from '../src/brain.js';
import { parseMovePrefs, mergeMovePrefs, describeMovePrefs, avoids } from '../src/movePrefs.js';
import { suggestionsFor } from '../src/app.js';

const NOW = new Date('2026-12-12T20:00:00Z');
function chat(extra = {}) {
  let state = { level: 3, streak: 0, total: 0, profile: { goal: 'fat_loss', experience: 'some', days: 3 }, food: { avoid: {}, shift: 0, styles: [] }, ...extra };
  const say = (text) => { const r = handle(state, text, { now: NOW }); state = r.state; return { ...r, text: r.replies.join('\n') }; };
  say.state = () => state;
  return say;
}
const KNEE_HEAVY = /squat|lunge|step-up|wall sit|jumping jacks|high knees|leg press/i;
const names = (w) => w.exercises.map((e) => e.name);

test('move preferences are understood; food and small talk are left alone', () => {
  assert.deepEqual(parseMovePrefs('bad knees').avoid, ['knees']);
  assert.deepEqual(parseMovePrefs('my knees hurt').avoid, ['knees']);
  assert.deepEqual(parseMovePrefs('I have bad knees, no jumping please').avoid, ['knees', 'jumping']);
  assert.deepEqual(parseMovePrefs('no burpees or lunges').avoid, ['burpees', 'lunges']);
  assert.deepEqual(parseMovePrefs("i don't like planks").avoid, ['planks']);
  assert.deepEqual(parseMovePrefs('more squats and push-ups').like, ['squats', 'push-ups']);
  assert.equal(parseMovePrefs('I love running').cardio, true);
  assert.equal(parseMovePrefs('no cardio').cardio, false);
  for (const t of ['no peanuts', 'no thanks', 'not today', 'i hate cilantro', 'I like asian food', 'skip', 'no problem']) {
    assert.equal(parseMovePrefs(t), null, t);
  }
});

test('liking a move undoes avoiding it, and the summary reads plainly', () => {
  const m = mergeMovePrefs(mergeMovePrefs(null, parseMovePrefs('no squats, bad knees')), parseMovePrefs('I like squats'));
  assert.deepEqual(m.avoid, ['knees']);
  assert.deepEqual(m.like, ['squats']);
  assert.equal(describeMovePrefs({ avoid: ['knees', 'jumping'], cardio: true }), 'easy on your knees · no jumping · cardio finishers');
});

test('bad knees: every workout skips knee-heavy moves, even leg day, and says so', () => {
  const prefs = { avoid: ['knees'], like: [] };
  for (let seed = 0; seed < 12; seed++) {
    for (const [equipment, focus] of [['bodyweight', 'full'], ['bodyweight', 'lower'], ['dumbbells', 'lower'], ['gym', 'lower'], ['bands', 'full']]) {
      const w = buildWorkout({ minutes: 45, equipment, focus, level: 3, seed, goal: 'fat_loss', prefs });
      assert.ok(w.exercises.length >= 3, `${equipment}/${focus} still has moves`);
      assert.ok(!names(w).some((n) => KNEE_HEAVY.test(n)), `${equipment}/${focus}/${seed}: ${names(w)}`);
      assert.equal(w.fits, 'easy on your knees');
    }
  }
});

test('liked moves come first; cardio finisher follows what she said', () => {
  const liked = buildWorkout({ minutes: 30, equipment: 'bodyweight', focus: 'full', level: 2, seed: 3, prefs: { avoid: [], like: ['planks'] } });
  assert.ok(names(liked).some((n) => /plank/i.test(n)));
  const noCardio = buildWorkout({ minutes: 30, equipment: 'bodyweight', focus: 'full', level: 2, seed: 0, goal: 'fat_loss', prefs: { avoid: [], like: [], cardio: false } });
  assert.ok(!names(noCardio).some((n) => /jumping jacks|mountain climbers|high knees|fast step-ups/i.test(n)));
  const cardio = buildWorkout({ minutes: 30, equipment: 'bodyweight', focus: 'full', level: 2, seed: 0, goal: 'muscle', prefs: { avoid: [], like: [], cardio: true } });
  assert.ok(names(cardio).some((n) => /jumping jacks|mountain climbers|high knees|fast step-ups/i.test(n)));
});

test('texting flow: hint on the first workouts, swap the open workout, remember it, show it in SETTINGS', () => {
  const say = chat();
  const first = say('30 min at home');
  assert.equal(first.intent, 'plan');
  assert.match(first.text, /Say "no burpees" or "bad knees"/);
  assert.ok(suggestionsFor('plan', say.state()).some((c) => c.text === 'bad knees'));

  const swapped = say('bad knees');
  assert.equal(swapped.intent, 'plan');
  assert.match(swapped.text, /Got it 👍 Easy on your knees from now on/);
  assert.match(swapped.text, /✅ Fits you: easy on your knees/);
  assert.ok(!KNEE_HEAVY.test(swapped.text.split('Here\'s your workout')[1]));
  assert.ok(!suggestionsFor('plan', say.state()).some((c) => c.text === 'bad knees'));

  say('done');
  const next = say('45 min at home, legs');
  assert.ok(!KNEE_HEAVY.test(next.text), next.text);
  assert.doesNotMatch(next.text, /Say "no burpees"/); // she already knows

  say('done');
  assert.equal(say('no jumping').intent, 'moves'); // no open workout: just remember it
  assert.match(say('settings').text, /🏃 Moves: easy on your knees · no jumping/);
  assert.match(say('moves').text, /easy on your knees · no jumping/);
  assert.match(say('clear moves').text, /back to the full mix/);
  assert.equal(say.state().moves, undefined);
});

test('the hint stops after two workouts, and setup ends with the hint and a cycle button', () => {
  const say = chat();
  say('20 min at home'); say('done');
  say('20 min at home'); say('done');
  assert.doesNotMatch(say('20 min at home').text, /Say "no burpees"/);

  let state = null;
  const r = (text) => { const o = handle(state, text, { now: NOW }); state = o.state; return o; };
  r('goals'); r('1'); r('2'); r('3'); r('skip'); r('skip');
  const done = r('2');
  assert.equal(done.intent, 'onboard_done');
  assert.match(done.replies.join('\n'), /Tell me anytime what you love or want to avoid/);
  assert.ok(suggestionsFor('onboard_done', state).some((c) => c.text === 'cycle'));
});

test('a move preference during setup is saved and the setup question is asked again', () => {
  let state = null;
  const r = (text) => { const o = handle(state, text, { now: NOW }); state = o.state; return o; };
  r('goals');
  const k = r('bad knees');
  assert.equal(k.intent, 'moves');
  assert.match(k.replies.join('\n'), /What's your main goal\?/);
  assert.deepEqual(state.moves.avoid, ['knees']);
});

test('more body parts: shoulders, neck, hips, ankles', () => {
  assert.deepEqual(parseMovePrefs('bad shoulder').avoid, ['shoulders']);
  assert.deepEqual(parseMovePrefs('stiff neck').avoid, ['neck']);
  assert.deepEqual(parseMovePrefs('my hip hurts').avoid, ['hips']);
  assert.deepEqual(parseMovePrefs('sprained ankle').avoid, ['ankles']);
  assert.ok(avoids({ avoid: ['shoulders'] }, 'Pike push-ups'));
  assert.ok(!avoids({ avoid: ['shoulders'] }, 'Wall angels'));
});

test('weak or strengthen: keep hard moves out and build the area up', () => {
  assert.deepEqual(parseMovePrefs('weak knees'), { avoid: ['knees'], like: [], cardio: undefined, strengthen: ['knees'], more: [] });
  assert.deepEqual(parseMovePrefs('my core is weak').strengthen, ['core']);
  assert.deepEqual(parseMovePrefs('my core is weak').avoid, []);
  assert.deepEqual(parseMovePrefs('想加强膝盖').strengthen, ['knees']);
  assert.equal(parseMovePrefs('I want to get stronger'), null, 'a goal, not a body part');
  assert.deepEqual(mergeMovePrefs({ avoid: [], like: [] }, { strengthen: ['core'] }).strengthen, ['core']);
  assert.deepEqual(mergeMovePrefs({ avoid: [], like: [] }, { more: ['legs'] }).more, ['legs']);
});

test('two wishes: a weak spot gets a gentle move, a muscle she wants stronger gets an extra one', () => {
  const g = (t) => { const p = parseMovePrefs(t); return { gentle: p?.strengthen ?? [], more: p?.more ?? [] }; };
  assert.deepEqual(g('i want stronger legs'), { gentle: [], more: ['legs'] });
  assert.deepEqual(g('加强腿部力量'), { gentle: [], more: ['legs'] });
  assert.deepEqual(g('improve my core strength'), { gentle: [], more: ['core'] });
  assert.deepEqual(g('i want stronger arms'), { gentle: [], more: ['arms'] });
  assert.deepEqual(g('腿没力'), { gentle: ['legs'], more: [] });
  assert.deepEqual(g('my glutes are weak'), { gentle: ['glutes'], more: [] });
  assert.deepEqual(g('加强腰部力量'), { gentle: ['back'], more: [] }, 'the back stays gentle, to be safe');
  assert.deepEqual(parseMovePrefs('腰不好').avoid, ['back']);
  assert.equal(parseMovePrefs('i want to get stronger'), null);
});
