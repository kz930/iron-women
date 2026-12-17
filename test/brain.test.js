import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, parseRequest, buildWorkout, workoutReminderMessage, morningMessage } from '../src/brain.js';

const tz = 'America/Los_Angeles';
const day1 = new Date('2026-12-12T18:00:00Z');
const day2 = new Date('2026-12-13T18:00:00Z');

function chat() {
  let state = null;
  return (text, now = day1) => {
    const r = handle(state, text, { now, tz });
    state = r.state;
    return r;
  };
}

test('realistic conversation: start, workout, done with feedback, next day harder', () => {
  const say = chat();
  assert.equal(say('START').intent, 'welcome');

  const plan = say('30 min at home, no equipment, legs');
  assert.equal(plan.intent, 'plan');
  assert.match(plan.replies[0], /30-min Legs & glutes workout \(no equipment, level 2\)/);
  assert.equal(plan.state.active.exercises.length, 5);
  assert.match(plan.replies[0], /Reply DONE/);

  const done = say('done! that was too easy');
  assert.equal(done.intent, 'log');
  assert.match(done.replies[0], /Streak: 1 day/);
  assert.match(done.replies[0], /Level 3\/5 next time/);
  assert.equal(done.state.level, 3);

  const plan2 = say('20 min dumbbells', day2);
  assert.equal(plan2.intent, 'plan');
  assert.match(plan2.replies[0], /level 3/);
  assert.match(plan2.replies[0], /Dumbbell|Goblet/);

  const done2 = say('finished', day2);
  assert.match(done2.replies[0], /Streak: 2 days/);
  assert.match(done2.replies[0], /Workouts: 2/);
});

test('follow-up: missing minutes is asked, then the plan uses the earlier equipment', () => {
  const say = chat();
  const ask = say('I want an upper body workout at the gym');
  assert.equal(ask.intent, 'ask_minutes');
  const plan = say('45');
  assert.equal(plan.intent, 'plan');
  assert.match(plan.replies[0], /45-min Upper-body workout \(gym/);
});

test('failure: DONE before any workout does not log anything', () => {
  const say = chat();
  const r = say('done');
  assert.equal(r.intent, 'log_without_workout');
  assert.equal(r.state.total, 0);
  assert.equal(r.state.streak, 0);
});

test('failure: second DONE the same day is not double counted', () => {
  const say = chat();
  say('15 min bodyweight');
  say('done');
  const again = say('done');
  assert.equal(again.intent, 'log_duplicate');
  assert.equal(again.state.total, 1);
});

test('failure: under 10 minutes asks for more time instead of a useless plan', () => {
  const say = chat();
  assert.equal(say('5 min home').intent, 'too_short');
  const plan = say('10');
  assert.equal(plan.intent, 'plan');
  assert.match(plan.replies[0], /no equipment/);
});

test('missed day resets the streak; level never leaves 1-5', () => {
  const say = chat();
  say('20 min home');
  say('done too hard');
  say('20 min home');
  const r = say('done too hard', new Date('2026-12-15T18:00:00Z'));
  assert.match(r.replies[0], /Streak: 1 day/);
  assert.equal(r.state.level, 1);
  say('20 min home', new Date('2026-12-16T18:00:00Z'));
  const r2 = say('done too hard', new Date('2026-12-16T18:00:00Z'));
  assert.equal(r2.state.level, 1);
});

test('STOP opts out and stays quiet until START', () => {
  const say = chat();
  assert.equal(say('STOP').intent, 'optout');
  const quiet = say('30 min home');
  assert.equal(quiet.intent, 'ignored_optout');
  assert.equal(quiet.replies.length, 0);
  assert.equal(say('START').intent, 'welcome');
});

test('onboarding: goal, experience and days shape the workout and the weekly count', () => {
  const say = chat();
  const w = say('goals');
  assert.equal(w.intent, 'onboard_goal');
  assert.match(w.replies[0], /main goal/);

  assert.equal(say('2').intent, 'onboard_experience');
  assert.equal(say('I train sometimes').intent, 'onboard_days');
  assert.equal(say('3').intent, 'onboard_body');
  assert.equal(say('skip').intent, 'onboard_diet');
  assert.equal(say('1').intent, 'onboard_reminders');
  const doneOnboarding = say('2');
  assert.equal(doneOnboarding.intent, 'onboard_done');
  assert.match(doneOnboarding.replies[0], /Build muscle · trains sometimes · 3 days a week/);
  assert.deepEqual(doneOnboarding.state.profile, { goal: 'muscle', skipped: false, experience: 'some', days: 3 });
  assert.equal(doneOnboarding.state.profile.body, undefined); // skipped: nothing stored

  const plan = say('I have 30 minutes at home and want to work my legs');
  assert.equal(plan.intent, 'plan');
  assert.match(plan.replies[0], /🎯 Goal: Build muscle/);
  assert.match(plan.replies[0], /Rest 60-90 sec/);
  assert.match(plan.replies[0], /: 4 rounds × /); // muscle goal adds a round

  const logged = say('done');
  assert.match(logged.replies[0], /This week: 1\/3/);
});

test('onboarding: beginner who wants to lose fat starts at level 1 with a cardio finisher', () => {
  const say = chat();
  say('START');
  say('lose weight');
  say('1');
  say('four');
  const plan = say('20 min at home');
  assert.match(plan.replies[0], /level 1/);
  assert.match(plan.replies[0], /circuit/);
  assert.match(plan.replies[0], /Jumping jacks|Mountain climbers|High knees|Fast step-ups/);
});

test('onboarding failure: a wrong answer repeats the question without moving on', () => {
  const say = chat();
  say('goals');
  const r = say('7');
  assert.equal(r.intent, 'onboard_retry');
  assert.match(r.replies[0], /Please reply 1, 2, 3 or 4/);
  assert.equal(r.state.onboarding, 'goal');
});

test('onboarding can be skipped, and a workout request jumps straight to a workout', () => {
  const say = chat();
  say('goals');
  assert.equal(say('skip').intent, 'onboard_skipped');
  assert.equal(say('hi').intent, 'welcome_back'); // does not ask the questions again

  const say2 = chat();
  say2('hi');
  const plan = say2('45 min gym upper body');
  assert.equal(plan.intent, 'plan');
  assert.equal(plan.state.onboarding, null);

  const say3 = chat();
  say3('goals');
  say3('skip');
  assert.equal(say3('goals').intent, 'onboard_goal'); // can set goals later
});

test('real user message with the number written as a word gets a workout right away', () => {
  const say = chat();
  say('Hi');
  const plan = say('I have thirty minutes at home and want to work my legs');
  assert.equal(plan.intent, 'plan');
  assert.match(plan.replies[0], /30-min Legs & glutes workout \(no equipment/);
});

test('parser understands written-out numbers', () => {
  assert.equal(parseRequest('forty-five minutes at the gym').minutes, 45);
  assert.equal(parseRequest('twenty five min with bands').minutes, 25);
  assert.equal(parseRequest('fifteen minutes').minutes, 15);
  assert.equal(parseRequest('an hour and a half').minutes, 90);
  assert.equal(parseRequest('one hour, dumbbells').minutes, 60);
  assert.equal(parseRequest('someone said I should do legs').minutes, null);
});

test('parser understands common phrasings', () => {
  assert.deepEqual(parseRequest('half an hour, dumbbells, booty'), { minutes: 30, equipment: 'dumbbells', focus: 'lower' });
  assert.deepEqual(parseRequest('1 hour gym full body'), { minutes: 60, equipment: 'gym', focus: 'full' });
  assert.equal(parseRequest('20 mins with resistance bands').equipment, 'bands');
});

test('body parts map to the right day: back is pulling, chest/arms is pushing, whole body mixes', () => {
  assert.equal(parseRequest('train my back').focus, 'back');
  assert.equal(parseRequest('my lower back feels weak').focus, 'back');
  assert.equal(parseRequest('30 min legs').focus, 'lower');
  assert.equal(parseRequest('chest and shoulders').focus, 'arms');
  assert.equal(parseRequest('toned arms please').focus, 'arms');
  assert.equal(parseRequest('upper body').focus, 'upper');
  assert.equal(parseRequest('whole body workout').focus, 'full');
  assert.equal(parseRequest('full-body').focus, 'full');
  const backMoves = ['Superman pulls', 'Reverse snow angels', 'Prone Y-T raises', 'Bird dogs (each side)'];
  for (let seed = 0; seed < 6; seed++) {
    const w = buildWorkout({ minutes: 30, equipment: 'bodyweight', focus: 'back', level: 2, seed });
    const back = w.exercises.filter((e) => backMoves.includes(e.name)).length;
    assert.ok(back >= 4, `seed ${seed}: only ${back} back moves`);
    assert.ok(!w.exercises.some((e) => /push-ups|dips/i.test(e.name)), 'no pushing moves on back day');
  }
});

test('first chat: hello asks only time and place; goals come right after the first DONE', () => {
  const say = chat();
  const w = say('hi');
  assert.equal(w.intent, 'welcome');
  assert.match(w.replies[0], /How much time do you have today/);
  assert.doesNotMatch(w.replies[0], /main goal/);

  const plan = say('20 min at home, no equipment');
  assert.equal(plan.intent, 'plan');

  const done = say('done');
  assert.equal(done.intent, 'log');
  assert.match(done.replies[0], /Logged![\s\S]*What's your main goal\?/);
  assert.equal(done.state.onboarding, 'goal');

  assert.equal(say('2').intent, 'onboard_experience');
  assert.equal(say('2').intent, 'onboard_days');
  assert.equal(say('3').intent, 'onboard_body');
  assert.equal(say('skip').state.profile.goal, 'muscle');
});

test('first chat: a goal answer right after hello still starts the setup', () => {
  const say = chat();
  say('hi');
  const r = say('I want to lose weight');
  assert.equal(r.intent, 'onboard_experience');
  assert.equal(r.state.profile.goal, 'fat_loss');
});

test('first chat: the goal question comes once, not again after the second workout', () => {
  const say = chat();
  say('hi'); say('20 min at home'); say('done');
  assert.equal(say('skip').intent, 'onboard_skipped');
  say('20 min at home', day2);
  assert.doesNotMatch(say('done', day2).replies[0], /main goal/);
});

test('first chat: after a real workout, setup does not offer a sample workout', () => {
  const say = chat();
  say('hi'); say('20 min at home'); say('done');
  assert.doesNotMatch(say('2').replies[0], /SAMPLE/);
});

test('too easy / too hard: the reply shows what changes next time, with real numbers', () => {
  const say = chat();
  say('20 min at home');
  const done = say('done, too easy');
  assert.match(done.replies[0], /Level 3\/5 next time/);
  assert.match(done.replies[0], /: 14 times \(was 12\)/);
  assert.match(done.replies[0], /: 50 sec \(was 40\)/);

  const up = say('too easy');
  assert.equal(up.intent, 'adjust');
  assert.match(up.replies[0], /Level 4\/5[\s\S]*And 3 rounds instead of 2/);

  say('too easy');
  const top = say('too easy');
  assert.equal(top.state.level, 5);
  assert.match(top.replies[0], /top level \(5\/5\) already/);

  const down = say('too hard');
  assert.match(down.replies[0], /Next time is a bit lighter: level 4\/5[\s\S]*\(was 18\)/);
});

test('too hard at the easiest level, and before any workout', () => {
  const say = chat();
  say('20 min at home'); say('done too hard');
  const low = say('too hard');
  assert.equal(low.state.level, 1);
  assert.match(low.replies[0], /easiest level \(1\/5\) already/);

  const fresh = chat();
  assert.match(fresh('too easy').replies[0], /Level 3\/5 next time 💪 A few more times per move/);
});

test('home equipment: remembered at home, skipped on trips or with NO WEIGHTS, and can be forgotten', () => {
  const say = chat();
  const first = say('20 min at home, small dumbbells');
  assert.match(first.replies[0], /\(dumbbells, level/);
  assert.equal(first.state.homeKit, 'dumbbells');
  say('done');

  const next = say('20 min', day2);
  assert.match(next.replies[0], /\(dumbbells, level[\s\S]*Using your dumbbells 🏠 No dumbbells today\? Reply NO WEIGHTS/);
  assert.match(say('I have 30 minutes at home and want to work my legs', day2).replies[0], /Legs & glutes workout \(dumbbells/);

  const swap = say('no weights', day2);
  assert.equal(swap.intent, 'plan');
  assert.match(swap.replies[0], /no equipment[\s\S]*I still remember your dumbbells/);
  assert.equal(swap.state.active.equipment, 'bodyweight');
  assert.equal(swap.state.homeKit, 'dumbbells');
  say('done', day2);

  const day3 = new Date('2026-12-14T18:00:00Z');
  assert.match(say('30 min at the hotel', day3).replies[0], /\(no equipment/);
  say('done', day3);
  assert.match(say('20 min, no equipment', day3).replies[0], /\(no equipment/);
  assert.match(say('45 min at the gym', day3).replies[0], /\(gym/);

  const forget = say("I don't have dumbbells anymore", day3);
  assert.equal(forget.intent, 'home_kit');
  assert.equal(forget.state.homeKit, undefined);
  assert.match(say('20 min at home', day3).replies[0], /\(no equipment/);
});

test('equipment words: "no weights" is not dumbbells, and Chinese words are understood', () => {
  assert.equal(parseRequest('20 min, no weights').equipment, 'bodyweight');
  assert.deepEqual(parseRequest('20分钟 在家 有小哑铃'), { minutes: 20, equipment: 'dumbbells', focus: null });
  assert.equal(parseRequest('30分钟 弹力带').equipment, 'bands');
  assert.equal(parseRequest('45分钟 健身房').equipment, 'gym');
  assert.equal(parseRequest('20分钟 酒店 徒手').equipment, 'bodyweight');
});

test('settings show what she has at home, and 7 changes it', () => {
  const say = chat();
  say('20 min with bands');
  assert.match(say('settings').replies[0], /7️⃣ Equipment at home: bands/);
  assert.equal(say('7').intent, 'equipment');
  assert.equal(say('2').state.homeKit, 'dumbbells');
});

test('EQUIPMENT command: see and set what she has at home', () => {
  const say = chat();
  const menu = say('equipment');
  assert.match(menu.replies[0], /At home you have: no equipment[\s\S]*2️⃣ Dumbbells/);
  assert.equal(say('2').state.homeKit, 'dumbbells');
  assert.match(say('20 min at home').replies[0], /\(dumbbells[\s\S]*Using your dumbbells/);
  say('器械');
  const none = say('1');
  assert.equal(none.state.homeKit, undefined);
  assert.match(say('20 min at home').replies[0], /\(no equipment/);
  assert.equal(say('3').intent !== 'home_kit', true); // a number later is not an equipment pick
});

test('equipment gone for good vs. just today', () => {
  for (const t of ['no dumbbells anymore', 'I gave away my dumbbells', 'my dumbbells are gone', 'I lost my dumbbells',
    'no longer have weights', '我没有哑铃了', '家里没有哑铃了', '哑铃不要了']) {
    const say = chat(); say('20 min with dumbbells'); say('done');
    const r = say(t);
    assert.equal(r.intent, 'home_kit', t);
    assert.equal(r.state.homeKit, undefined, t);
  }
  for (const t of ['no dumbbells today', 'I have no dumbbells at the hotel', '今天没有哑铃', '20 min, no weights', 'I lost 2 kg this week']) {
    const say = chat(); say('20 min with dumbbells'); say('done');
    const r = say(t);
    assert.equal(r.state.homeKit, 'dumbbells', t);
    assert.notEqual(r.intent, 'diet', t);
    assert.notEqual(r.intent, 'fridge', t);
  }
  const say = chat(); say('20 min with dumbbells'); say('done');
  const ask = say('no dumbbells today');
  assert.equal(ask.intent, 'ask_minutes');
  assert.match(say('20').replies[0], /\(no equipment/);
});

test('home dumbbells or bands go where they fit: pulls and one squat or hinge, never core, 1 to 3 per workout', () => {
  const kitRe = { dumbbells: /dumbbell|goblet|weighted|suitcase/i, bands: /band/i };
  const coreBody = /^(Plank|Dead bugs|Bicycle crunches|Side plank \(each side\))$/;
  for (const equipment of ['dumbbells', 'bands']) {
    for (const focus of ['full', 'lower', 'upper', 'back', 'arms', 'core']) {
      for (const minutes of [15, 20, 30, 45]) {
        for (let seed = 0; seed < 12; seed++) {
          const w = buildWorkout({ minutes, equipment, focus, level: 2, seed });
          const kit = w.exercises.filter((e) => kitRe[equipment].test(e.name));
          const where = `${equipment} ${focus} ${minutes} #${seed}`;
          assert.ok(kit.length >= 1 && kit.length <= 3, `${where}: ${kit.length} moves with equipment`);
          assert.ok(kit.length < w.exercises.length, `${where}: every move uses equipment`);
          if (focus === 'full' || focus === 'upper') assert.ok(/row|flye|pull|pulldown/i.test(kit.map((e) => e.name).join()), `${where}: no pull with equipment`);
          if (focus === 'core') assert.ok(w.exercises.filter((e) => coreBody.test(e.name)).length >= 2, `${where}: core uses equipment`);
        }
      }
    }
  }
});

test('bodyweight and gym workouts are unchanged by the home equipment rule', () => {
  const w = buildWorkout({ minutes: 30, equipment: 'bodyweight', focus: 'full', level: 2, seed: 0 });
  assert.ok(w.exercises.every((e) => !/dumbbell|band/i.test(e.name)));
  const g = buildWorkout({ minutes: 30, equipment: 'gym', focus: 'full', level: 2, seed: 0 });
  assert.equal(g.exercises[0].name, 'Leg press');
});

test('no equipment means no equipment: bodyweight plans never use dumbbells, bands or machines', () => {
  const kit = /dumbbell|goblet|weighted|suitcase|band|cable|machine|barbell|kettlebell|pull-?up|pulldown|leg press|hanging|bench/i;
  for (const focus of ['full', 'lower', 'upper', 'back', 'arms', 'core']) {
    for (const minutes of [10, 20, 30, 45, 90]) {
      for (const prefs of [null, { avoid: ['knees', 'wrists', 'back'] }, { avoid: ['jumping', 'lunges', 'squats', 'push-ups', 'planks'] }]) {
        for (let seed = 0; seed < 10; seed++) {
          const w = buildWorkout({ minutes, equipment: 'bodyweight', focus, level: 3, seed, goal: 'fat_loss', prefs });
          for (const e of w.exercises) assert.doesNotMatch(e.name, kit, `${focus} ${minutes} #${seed}`);
        }
      }
    }
  }
  const say = chat();
  for (const t of ['20 min', '30 min legs', '20 min at home']) {
    assert.equal(say(t).state.active.equipment, 'bodyweight', t);
    say('skip');
  }
});

test('warm-up and cool-down match the day, and skip knee-heavy moves for bad knees', () => {
  const say = chat();
  const legs = say('30 min legs');
  assert.match(legs.replies[0], /🔥 Warm up 3 min: march in place · leg swings · hip circles · slow half squats/);
  assert.match(legs.replies[0], /🧊 Cool down 4 min: standing quad stretch · hamstring stretch · figure-4 glute stretch · child's pose/);
  say('skip');
  assert.match(say('30 min upper body').replies[0], /Warm up 3 min: march in place · arm circles · cat-cow · wall push-ups[\s\S]*Cool down 3 min: chest opener stretch/);
  say('skip'); say('bad knees');
  const knees = say('30 min legs').replies[0];
  assert.doesNotMatch(knees.match(/🔥.*\n/)[0], /squat/);
  assert.doesNotMatch(knees.match(/🧊.*/)[0], /child's pose/);
});

test('yoga & stretch: a timed session of poses, no equipment, logged without changing the level', () => {
  const say = chat();
  const s = say('stretch');
  assert.equal(s.intent, 'plan');
  assert.equal(s.state.active.kind, 'flow');
  assert.match(s.replies[0], /15 min stretch[\s\S]*🧘 15-min Yoga & stretch \(no equipment\)[\s\S]*Child's pose: 60 sec/);
  assert.match(s.replies[0], /Low lunge: 30 sec each side/);
  const secs = s.state.active.exercises.reduce((t, e) => { const [, n, x] = e.dose.match(/^(\d+) × (\d+)s$/); return t + n * x; }, 0);
  assert.ok(secs >= 9 * 60 && secs <= 15 * 60, `${secs} sec of holds`);

  const done = say('done, too easy');
  assert.match(done.replies[0], /Nice stretch\. Your strength level stays at 2\/5/);
  assert.equal(done.state.level, 2);

  assert.equal(say('30 min yoga').state.active.minutes, 30);
  say('done');
  assert.equal(say('瑜伽 20分钟').state.active.kind, 'flow');
  say('done');
  assert.equal(say('did yoga for 45 minutes').intent, 'move_log'); // past tense: logs what she did on her own
  assert.equal(say('5 min stretch').intent, 'too_short');
});

test('yoga & stretch for bad knees or wrists leaves out poses that press on them', async () => {
  const { buildFlow } = await import('../src/mobility.js');
  const knees = buildFlow({ minutes: 30, prefs: { avoid: ['knees'] } }).exercises.map((e) => e.name).join();
  assert.doesNotMatch(knees, /Child's pose|Low lunge|Pigeon|Cat-cow|Thread the needle/);
  assert.match(knees, /Knees-to-chest hug/);
  const wrists = buildFlow({ minutes: 30, prefs: { avoid: ['wrists'] } }).exercises.map((e) => e.name).join();
  assert.doesNotMatch(wrists, /Downward dog|Cat-cow|Thread the needle/);
});

test('WARM UP and COOL DOWN on their own: for today\'s body part, not logged', () => {
  const say = chat();
  const w = say('warm up');
  assert.equal(w.intent, 'mobility');
  assert.match(w.replies[0], /🔥 2-min warm-up:\n1\. March in place: 45 sec/);
  say('30 min legs');
  assert.match(say('warm up').replies[0], /warm-up for legs & glutes[\s\S]*Leg swings: 40 sec each side/);
  const c = say('cool down');
  assert.match(c.replies[0], /cool-down for legs & glutes[\s\S]*Child's pose: 45 sec[\s\S]*Text STRETCH/);
  assert.equal(c.state.total, 0);
  assert.ok(c.state.active, 'the open workout stays open');
  assert.equal(say('热身').intent, 'mobility');
  assert.equal(say('cool down').state.active.kind, undefined); // cool down is not a yoga session
});

test('people learn about stretching: welcome, rest days, tired, help', () => {
  const say = chat();
  assert.match(say('hi').replies[0], /Text STRETCH for yoga & stretching/);
  assert.match(say('skip').replies[0], /STRETCH for an easy 15 min/);
  assert.match(say('I feel tired').replies[0], /Feeling stiff\? Text STRETCH/);
  assert.match(say('help').replies[0], /STRETCH or "20 min yoga"/);
});

test('Chinese hello gets the welcome; stretch during setup pauses it until the next DONE', () => {
  const say = chat();
  assert.equal(say('你好').intent, 'welcome');
  say('20 min legs'); say('done');
  const s = say('拉伸！');
  assert.match(s.replies[0], /15-min Yoga & stretch/);
  assert.match(say('done').replies[0], /Nice stretch[\s\S]*What's your main goal/);
});

test('short workouts get a short warm-up and cool-down', () => {
  const say = chat();
  const short = say('10 min at home').replies[0];
  assert.match(short, /🔥 Warm up 1 min: march in place · arm circles\n/);
  assert.match(short, /🧊 Cool down 2 min: hamstring stretch · figure-4 glute stretch\n/);
  assert.match(say('30 min at home').replies[0], /🔥 Warm up 2 min: march in place · arm circles · hip circles · slow half squats/);
});

test('food-style question: other messages are answered, real answers still count', () => {
  const after = (text) => { const say = chat(); say('meals'); return say(text); };
  assert.equal(after('stats').intent, 'stats');
  assert.match(after('我想练手臂 15分钟 有哑铃').replies[0], /15-min Chest, shoulders & arms workout \(dumbbells/);
  assert.equal(after('I have chicken, rice and broccoli').intent, 'fridge');
  assert.equal(after('I had 2 eggs for breakfast').intent, 'eatlog');
  assert.match(after('45 min at the gym, upper body').replies[0], /45-min Upper-body workout \(gym/);
  assert.match(after('1 3').replies[0], /Chinese \/ Asian, Mediterranean/);
  assert.match(after('Thai').replies[0], /Got it/);
});

test('Chinese body parts pick the day', () => {
  const day = (t) => chat()(t).replies[0].split('\n')[0];
  assert.match(day('练腿 20分钟'), /Legs & glutes/);
  assert.match(day('上半身 20分钟'), /Upper-body/);
  assert.match(day('练背 20分钟'), /Back/);
  assert.match(day('核心 20分钟'), /Core/);
  assert.match(day('全身 20分钟'), /Full-body/);
});

test('height/weight question: a message with no numbers is answered, numbers still count', () => {
  const after = (text) => { const say = chat(); say('settings'); say('2'); return say(text); };
  assert.equal(after('undo').intent, 'eatlog_undo');
  assert.equal(after('stats').intent, 'stats');
  assert.equal(after('165 cm, 60 kg, 25').intent, 'body_saved');
  assert.equal(after('skip').intent, 'onboard_skipped');
});

test('experience sets the level after the first workout, unless she already said too easy or too hard', () => {
  const levelAfter = (exp, extra = []) => {
    const say = chat();
    for (const t of ['hi', '20 min at home', ...extra, 'done', '2', exp, '3', 'skip']) say(t);
    return say('20 min at home').replies[0].match(/level (\d)/)[1];
  };
  assert.equal(levelAfter('1'), '1');
  assert.equal(levelAfter('3'), '3');
  const say = chat();
  for (const t of ['hi', '20 min at home', 'done too easy', '2', '1', '3', 'skip']) say(t);
  assert.match(say('20 min at home').replies[0], /level 3/, 'her "too easy" wins over "just starting"');
});

test('distances become minutes, and a run with no time asks how long', () => {
  const one = (...msgs) => { const say = chat(); let r; for (const m of msgs) r = say(m); return r.replies[0]; };
  assert.match(one('walked 5k'), /Walk · 60 min/);
  assert.match(one('ran 3 miles'), /Run · 31 min/);
  assert.match(one('did a 5k'), /Run · 33 min/);
  assert.match(one('ran'), /How long did you run\?/);
  assert.match(one('ran', '30'), /Logged: Run · 30 min/);
  assert.match(one('ran', '20 min at home'), /20-min Full-body workout/);
});

test('a goal in her own words sets the goal and gives a safe pace', () => {
  const say = chat();
  const r = say('I want to lose 10 pounds by christmas');
  assert.equal(r.intent, 'goal_set');
  assert.match(r.replies[0], /lose fat 🎯[\s\S]*10 lb takes about 5 to 10 weeks/);
  assert.equal(r.state.profile.goal, 'fat_loss');
  assert.match(chat()('I want to lose 5 kg').replies[0], /5 kg takes about/);
  assert.equal(chat()('goal build muscle').state.profile.goal, 'muscle');
  assert.equal(chat()('I want 30 min legs').intent, 'plan');
});

test('a weak spot adds one gentle move, and every workout has a form check', () => {
  const say = chat();
  assert.equal(say('weak knees').intent, 'moves');
  const legs = say('30 min legs').replies[0];
  assert.match(legs, /2 rounds × 10 times \([^)]*\) 💚 gentle, for your knees/);
  assert.doesNotMatch(legs, /squats:|lunges|step-up|wall sit/i);
  assert.match(legs, /⚠️ Form check, [a-z -]+: /);
  assert.match(chat()('30 min at the gym, full body').replies[0], /⚠️ Form check, leg press:/);
  assert.equal(chat()('bad shoulder').intent, 'moves', 'a body part, not an arms day');
  assert.match(chat()('weak core').replies[0], /adds a gentle move to build your core up/);
  const say2 = chat();
  assert.match(say2('I want stronger legs').replies[0], /extra move for your legs[\s\S]*lean toward leg days/);
  assert.match(say2('30 min upper body').replies[0], /💪 extra, for stronger legs/);
  say2('done');
  assert.match(say2('next workout').replies[0], /Legs & glutes workout/);
});

test('healed, pregnancy, postpartum and soreness get safe replies', () => {
  let say = chat();
  say('bad knees');
  assert.match(say('my knees are fine now').replies[0], /knee limits are off/);
  assert.doesNotMatch(say('SETTINGS').replies[0], /easy on your knees/);

  say = chat();
  assert.match(say('I am pregnant').replies[0], /won't send workout plans[\s\S]*Walking/);
  const w = say('20 min at home');
  assert.equal(w.intent, 'walk_only'); assert.doesNotMatch(w.replies.join(' '), /🏋️|crunch|plank/);
  assert.match(say('I had my baby 3 weeks ago').replies[0], /checkup around 6 weeks/);
  assert.match(say('SETTINGS').replies[0], /gentle after your baby/);
  assert.doesNotMatch(say('SETTINGS').replies[0], /safe for pregnancy/);

  for (const t of ['sore from yesterday', 'my legs are sore', '全身酸痛']) assert.equal(chat()(t).intent, 'sore', t);
  assert.equal(chat()('sore knees').intent, 'moves');
  assert.equal(chat()('my legs are sore, 20 min at home').intent, 'plan');
});

test('muscle soreness is not an injury: no pain warning on top of the gentle-day reply', async () => {
  const { safetyLevel } = await import('../src/safety.js');
  assert.equal(safetyLevel('全身酸痛'), null);
  assert.equal(safetyLevel('so sore and achy'), null);
  assert.equal(safetyLevel('膝盖酸痛'), 'pain');
  assert.equal(safetyLevel('my knee hurts'), 'pain');
});

test('eating safety: very low calories, skipping meals, a binge, purging', () => {
  assert.equal(chat()('should I eat 800 calories a day').intent, 'food_safety_lowcal');
  assert.equal(chat()('我想每天只吃800卡').intent, 'food_safety_lowcal');
  assert.equal(chat()('should I skip dinner to lose weight').intent, 'food_safety_skip');
  const binge = chat()('I binge ate last night');
  assert.equal(binge.intent, 'food_safety_binge');
  assert.doesNotMatch(binge.replies[0], /log|text what you ate/i);
  assert.match(chat()('I make myself throw up after eating').replies[0], /741741/);
  assert.equal(chat()('I had pizza').intent, 'eatlog');
});

test('change today\'s workout: shorter, or swap a move just for today', () => {
  const say = chat();
  say('30 min at home');
  assert.match(say('make it shorter').replies[0], /in 15 minutes/);
  const before = say('30 min at home').state.active.exercises.map((e) => e.name);
  const r = say('swap 2');
  assert.ok(!r.state.active.exercises.some((e) => e.name === before[1]));
  assert.equal(r.state.moves, undefined, 'nothing saved for good');
  assert.match(say('swap the squats').replies[0], /Swapped out [\s\S]*"no squats"/);
});

test('a progress question mid-setup is answered, then the setup goes on', () => {
  const say = chat();
  say('hi'); say('30 min at home'); say('done');
  const r = say('how am I doing');
  assert.equal(r.intent, 'stats');
  assert.match(r.replies[0], /back to my question[\s\S]*main goal/);
  assert.equal(say('2').intent, 'onboard_experience');
});

test('UNDO takes back a whole meal message; reps and body stats are understood anytime', async () => {
  const d = await import('../src/daily.js');
  const st = {}; const date = '2026-12-15';
  d.logItems(st, [{ name: 'eggs', qty: 2, kcal: 140, protein: 12 }, { name: 'toast', kcal: 80, protein: 3 }], { date });
  d.logItems(st, [{ name: 'banana', kcal: 100, protein: 1 }], { date });
  assert.match(d.handleFoodLog(st, 'undo', { date }).text, /banana/);
  assert.match(d.handleFoodLog(st, 'undo', { date }).text, /eggs \+ toast/);
  assert.equal(st.foodLog.entries.length, 0);

  assert.match(chat()('I did 50 pushups').replies[0], /Logged: Strength · 50 push-ups/);
  assert.match(chat()('做了50个俯卧撑').replies[0], /50 push-ups/);
  assert.equal(chat()('I did 30 min of squats and lunges').intent, 'move_log');
  assert.notEqual(chat()('I want to do 100 squats').intent, 'move_log');

  const r = chat()("I'm 5'4 140lb 30");
  assert.equal(r.intent, 'body_saved');
  assert.equal(r.state.profile.body.age, 30);
});

test('fridge ideas: a food she never said she has is listed as needed', async () => {
  const f = await import('../src/fridge.js');
  const fake = JSON.stringify({ have: ['eggs', 'spinach', 'rice'], lacking: [], ideas: [{ name: 'Spinach and Egg Fried Rice', minutes: 20, uses: ['eggs', 'spinach', 'rice'], missing: [], steps: ['a'], kcal: 520, protein: 20 }] });
  const fetchImpl = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: fake } }], usage: {} }), text: async () => '' });
  const r = await f.fridgeIdeas({ text: 'eggs and spinach', llm: { fetchImpl, apiKey: 'x', baseUrl: 'http://x', model: 'm' } });
  assert.deepEqual(r.ideas[0].missing, ['rice']);
});

test('what is this, tone up, and no made-up goal amount', async () => {
  assert.equal(chat()('what is this?').intent, 'intro');
  assert.equal(chat()('how does this work?').intent, 'intro');
  assert.equal(chat()('tone up').intent, 'goal_set');
  assert.equal(chat()('I want to get toned').intent, 'goal_set');
  const u = await import('../src/understand.js');
  assert.deepEqual(u.keepHerNumbers({ commands: ['goal lose fat 10 lb'] }, 'lose fat').commands, ['goal lose fat']);
  assert.deepEqual(u.keepHerNumbers({ commands: ['goal lose fat 10 lb'] }, 'I want to lose ten pounds').commands, ['goal lose fat 10 lb']);
});

test('83-message sweep fixes: honesty, privacy, health, how-to, logging, food answers', async () => {
  const one = (t) => chat()(t);
  assert.match(one('are you a real person?').replies[0], /AI coach, not a person/);
  assert.match(one('is my data safe?').replies[0], /phone number is not stored/);
  for (const t of ['I have scoliosis', 'I have asthma', 'I have arthritis in my hands', 'I have high blood pressure', '我有高血压']) {
    const r = one(t);
    assert.equal(r.intent, 'health_note', t);
    assert.match(r.replies[0], /doctor/);
  }
  assert.match(one('how do I do reverse snow angels').replies[0], /Lie face down/);
  assert.equal(one('死虫式怎么做').intent, 'how_to');
  assert.equal(one('what is the best way to lose fat').intent === 'how_to', false);
  assert.match(one('did a 45 min pilates class').replies[0], /Pilates · 45 min/);
  assert.match(one('played tennis for an hour').replies[0], /Tennis · 60 min/);
  assert.equal(one('I went to the gym').intent, 'ask_move_minutes');
  const y = chat(); y('I did yoga yesterday');
  assert.match(y('45').replies[0], /Logged for yesterday: Yoga · 45 min/);
  assert.equal(one('I got dumbbells').state.homeKit, 'dumbbells');
  assert.match(one("I can't do push-ups").replies[0], /No push-ups[\s\S]*against a wall/);
  assert.equal(one("I'm lactose intolerant").intent, 'diet');
  assert.equal(one("I don't eat pork").intent, 'diet');
  assert.notEqual(one('I have dumbbells and a mat').intent, 'fridge');
  assert.equal(one('what should I eat after a workout').intent, 'food_faq');
  assert.equal(one('high protein snacks?').intent, 'food_faq');
  assert.equal(one('what do you know about me').intent, 'settings');
  assert.equal(one("I'm new, how do I start?").intent, 'intro');
});

test('16-flow fixes: reminder questions, refocus, food mid-setup, yesterday food, burn, reset', async () => {
  const c = chat(); c('remind me to work out at 7am');
  const r1 = c('what reminders do I have');
  assert.match(r1.replies[0], /7:00 am/);
  assert.equal(r1.state.reminders.on, true);
  const w = chat(); w('30 min at home');
  assert.match(w('legs').replies[0], /30-min Legs/);
  const s = chat(); s('I want to lose 15 lb'); s("5'4\", 160 lb, 32");
  const r3 = s('I had 2 eggs and toast');
  assert.match(r3.replies.at(-1), /back to my question[\s\S]*How fast/);
  const y = chat();
  assert.match(y('I had 2 glasses of wine and pizza last night').replies[0], /Logged for yesterday/);
  assert.match(y('calories today').replies[0], /Nothing logged yet today/);
  const b = chat(); b('20 min at the gym'); b('done');
  assert.match(b('how many calories did I burn').replies[0], /cal burned/);
  assert.equal(chat()('reset everything').intent, 'reset_help');
  assert.equal(chat()('how bad is that?').intent, 'reassure');
});

test('big test round: purging, gluten, floor, pounds, mixed meals, fixed answers, machines', async () => {
  const { foodSafety } = await import('../src/foodSafety.js');
  assert.equal(foodSafety('i threw up after dinner on purpose').intent, 'food_safety_purge');
  assert.equal(foodSafety('i threw up after dinner, food poisoning'), null);
  assert.equal(chat()("I'm gluten free").intent, 'diet');
  assert.equal(parseRequest('peanut butter toast').focus, null);
  const f = chat(); f("no floor work, I'm in an office");
  const plan = f('20').replies[0];
  assert.doesNotMatch(plan, /plank|crunch|bridge|snow angel|child's pose|cat-cow/i);
  assert.deepEqual(f('stretch').state.moves.avoid, ['floor moves']);
  const { parseBody } = await import('../src/body.js');
  assert.equal(parseBody("5'6, 150, 28").weightKg, 68);
  assert.equal(chat()('I had a big mac and fries').intent, 'eatlog_ai');
  assert.equal(chat()('i had a chicken burrito and a latte').intent, 'eatlog');
  for (const t of ["what's a good split for 4 days a week", 'should I do cardio or weights first', 'my friend wants to join, how',
    'period cramps, what workout', "I'm breastfeeding, how many calories should I eat", "I'm 16 and want to lose weight", 'I only have a kettlebell']) {
    assert.equal(chat()(t).intent, 'answer', t);
  }
  assert.match(chat()('jumped rope for 10 min').replies[0], /Jump rope · 10 min/);
  const h = chat(); h('20 min at home');
  assert.equal(h('太难了').intent, 'adjust');
});

test('swap one meal: lunch flips to the other choice and back', async () => {
  const say = chat(); say('meals'); say('6');
  const a = say('swap lunch');
  assert.equal(a.intent, 'meal_swap');
  const first = a.replies[0].match(/Now: (.+)\./)[1];
  const b = say('swap lunch');
  assert.notEqual(b.replies[0].match(/Now: (.+)\./)[1], first);
  assert.equal(say('换晚餐').intent, 'meal_swap');
});

test('round 3: today edits, kit with a weight, recipes, budgets, housework, UNDO a move, reminders, goals, weight', async () => {
  let h = chat(); h('30 min at home');
  assert.match(h('actually make it 20').replies[0], /20-min .*level 2/);
  assert.equal(h('can i do this workout at the park').intent, 'plan_where');
  assert.match(h('give me a harder workout').replies[0], /level 3\/5/);
  h = chat(); h('45 min gym full body');
  const lp = h('i dont have a leg press machine').replies[0];
  assert.match(lp, /Swapped out leg press/); assert.doesNotMatch(lp.split('\n\n')[1], /leg press/i);
  h = chat(); h('i have 5 lb dumbbells');
  assert.match(h('25 min upper body').replies[0], /dumbbells/);
  assert.match(chat()('i had a whole pizza').replies[0], /8 slices/);
  const v = chat()('can you give me a high protein vegetarian dinner');
  assert.equal(v.intent, 'recipe_ideas'); assert.equal(v.state.food?.avoid?.diet ?? null, null);
  assert.equal(chat()('i only have 10 dollars for groceries this week').intent, 'food_faq');
  assert.match(chat()('cleaned the house for an hour').replies[0], /Housework · 60 min/);
  h = chat(); h('ran 3 miles');
  assert.equal(h('undo').intent, 'move_undo'); assert.equal(h('stats').state.total, 0);
  h = chat(); h('reminders on');
  h('no more morning messages');
  assert.match(h('reminders').replies[0], /☀️ off .*🌙 9:00 pm/);
  const g = chat()('my goal is to run a 5k');
  assert.equal(g.state.profile.goal, 'health');
  h = chat(); h('5\'4", 150 lb, 30');
  assert.match(h('i weigh 146 now').replies[0], /146 lb .*4 lb down/);
  assert.match(chat()("i'm 5'2 and 180 lbs, am i obese").replies[0], /BMI is about 33/);
  assert.deepEqual(chat()('im pregant').state.moves.avoid, ['pregnancy']);
  for (const t of ['i feel nauseous during workouts', "i'm in a wheelchair", 'what should I eat before a morning workout', "i don't cook", 'who made you',
    'can i use this on android', 'text me less', 'i ate nothing today', 'how much does this cost']) assert.equal(chat()(t).intent, 'answer', t);
  assert.equal(chat()('i wanna start working out but idk where to start').intent, 'intro');
});

test('missing equipment on today\'s workout, and meal-idea asks that save nothing', () => {
  let h = chat(); h('20 min at home');
  assert.match(h("I don't have a leg press").replies[0], /doesn't use a leg press/);
  assert.match(h('i dont have a mat').replies[0], /No mat needed/);
  h = chat(); h('45 min gym');
  assert.match(h('i dont have cables').replies[0], /Swapped out seated cable row/);
  const v = chat()('vegan breakfast ideas');
  assert.equal(v.intent, 'recipe_ideas'); assert.equal(v.state.food?.avoid?.diet ?? null, null);
});

test('round 4: logs, food answers, health limits, level feedback', () => {
  assert.match(chat()('swam 20 laps').replies[0], /Swim · 30 min/);
  assert.match(chat()('30 min stairmaster').replies[0], /Stairs · 30 min/);
  assert.equal(chat()('30 min run').intent, 'plan');
  const d = chat()("what's a good dinner under 500 calories");
  assert.equal(d.intent, 'recipe_ideas'); assert.match(d.replies[0], /under 500 cal/);
  assert.equal(chat()('is 1000 calories a day ok').intent, 'food_safety_lowcal');
  assert.equal(chat()('i drink 3 cokes a day').intent, 'answer');
  assert.notEqual(chat()('meal plan for the week').intent, 'answer');
  assert.deepEqual(chat()("i'm halal").state.food.avoid.other, ['pork', 'alcohol']);
  for (const t of ['i think i have an eating disorder', 'remind me to drink water', 'can i work out every day', 'i have a 20 lb kettlebell']) assert.equal(chat()(t).intent, 'answer', t);
  for (const [t, part] of [['i have plantar fasciitis', 'ankles'], ["i'm recovering from acl surgery", 'knees'], ['i have diastasis recti', 'diastasis'], ['i get shin splints when i run', 'ankles']]) {
    const r = chat()(t); assert.equal(r.intent, 'health_note', t); assert.deepEqual(r.state.moves.avoid, [part], t);
  }
  assert.match(chat()("i'm 6 months postpartum").replies[0], /my doctor cleared me/);
  assert.equal(chat()('hii im sarah').intent, 'welcome');
  assert.equal(chat()("i'm a beginner, make it easier").state.level, 1);
  let h = chat(); h('15 min hotel'); h('done');
  assert.match(h('it was perfect').replies[0], /Same level next time/);
  h = chat(); h('30 min gym legs');
  assert.equal(h('i dont have a hip thrust machine').intent, 'plan_has');
  h = chat(); h('ran 20 min');
  assert.match(h('stats').replies[0], /This week: 1 day/);
});

test('round 5: conceiving, goals, BMI, own workouts, distances, diet changes, places', () => {
  const ttc = chat()("i'm trying to get pregnant");
  assert.equal(ttc.intent, 'answer'); assert.equal(ttc.state?.moves?.avoid?.includes('pregnancy') ?? false, false);
  assert.equal(chat()('im trying to gain weight').state.profile.goal, 'muscle');
  assert.match(chat()('i want to lose weight and build muscle').replies[0], /you get both/);
  assert.match(chat()("bmi 5'3 130").replies[0], /BMI is about 23/);
  assert.match(chat()('i did a 30 minute youtube workout').replies[0], /Workout · 30 min/);
  let h = chat(); h('i worked out'); assert.match(h('45').replies[0], /Workout · 45 min/);
  assert.match(chat()('swam 1500m').replies[0], /Swim · 38 min/);
  assert.match(chat()('rowed 2000 meters').replies[0], /Rowing · 10 min/);
  assert.match(chat()('i ate an entire bag of chips').replies[0], /a big bag of chips/);
  h = chat(); h("i'm vegan now"); assert.equal(h("i'm not vegan anymore").state.food.avoid.diet, undefined);
  h = chat(); h('30 min upper body dumbbells');
  assert.match(h("i don't have dumbbells today").replies[0], /with no equipment/);
  h = chat(); h('20'); assert.equal(h('at home').intent, 'plan_where');
  h = chat(); h('20 min at home'); assert.match(h('gym').replies[0], /\(gym, level 2\)/);
  assert.deepEqual(chat()('can i do this workout in my apartment without making noise').state.moves.avoid, ['jumping']);
  for (const t of ["i'm depressed", 'i have a cold, should i work out', 'can you see my photos', 'hola, hablas español?', 'i had nothing but coffee today', 'i have nothing in my fridge', 'my period is late']) assert.equal(chat()(t).intent, 'answer', t);
  assert.notEqual(chat()('i like korean food').intent, 'answer');
});

test('round 6: food with a workout, variety, setup feedback, friends, diets, travel', () => {
  const both = chat()('ran 3 miles this morning and had a smoothie after');
  assert.equal(both.intent, 'move_log+eatlog'); assert.match(both.replies[1], /smoothie/);
  assert.match(chat()('had chicken and rice for lunch and went for a 30 min walk').replies[0], /To log the food too/);
  let h = chat(); const first = h('20 min at home').replies[0];
  const diff = h("i'm bored of my workouts");
  assert.match(diff.replies[0], /something different/);
  const names = (s) => [...s.matchAll(/^\d\. ([^:]+):/gm)].map((m) => m[1]);
  assert.ok(names(diff.replies[0]).filter((n) => names(first).includes(n)).length <= 1);
  h = chat(); h('hello'); h('30'); h('done');
  const fb = h('too easy'); assert.equal(fb.intent, 'adjust'); assert.match(fb.replies[0], /Now back to my question/);
  assert.equal(chat()('im new to working out, 15 min at home').state.level, 1);
  assert.match(chat()('i ate a whole sleeve of cookies').replies[0], /a sleeve of cookies/);
  assert.match(chat()('my friend has an eating disorder, how can i help').replies[0], /kind of you/);
  for (const t of ['what about keto', 'i want to stop eating junk food', 'why am i not losing weight', "i'm traveling next week", 'i love you', 'change my name', 'what time is it', 'i want to train for a pull up', "i'm at 1200 calories today, is that enough", 'i had a miscarriage']) assert.equal(chat()(t).intent, 'answer', t);
  assert.equal(chat()('hi my name is sarah').intent, 'welcome');
  assert.equal(chat()('i have dumbbells and a bench').intent, 'home_kit');
});

test('round 7: bare minutes, staples, extras, skipped meals, period day, races, pace', () => {
  assert.match(chat()('gym 45').replies[0], /45-min .*gym/);
  assert.match(chat()('legs 25 home').replies[0], /25-min Legs/);
  assert.match(chat()('upper body with bands 20').replies[0], /\(bands, level 2\)/);
  assert.match(chat()('i ate 2 bananas').replies[0], /2 × banana/);
  assert.match(chat()('coffee with milk').replies[0], /coffee with milk/);
  assert.equal(chat()('i had greek yogurt with berries').intent, 'eatlog');
  assert.match(chat()("i'm on day 3 of my period").replies[0], /Cycle day 3/);
  assert.notEqual(chat()('i skipped my workout today').intent, 'ask_move_minutes');
  assert.match(chat()('ran a half marathon today!!').replies[0], /Run · 137 min/);
  assert.equal(chat()("i'm vegetarian but eat fish").state.food.avoid.diet, 'pescatarian');
  for (const t of ['i didnt eat breakfast', 'had mcdonalds', 'ive only had 800 calories today', 'i ate like 800 calories today', 'I had about 1500 calories today', 'im exhausted but want to do something']) assert.equal(chat()(t).intent, 'answer', t);
  assert.equal(chat()('i only eat 800 calories').intent, 'food_safety_lowcal');
  const h = chat(); h("5'5 150 28");
  assert.equal(h('pace faster').intent, 'pace_none');
});

test('round 8: diet asks, health notes, push-ups, cramps, eating out, setup "it was ok"', () => {
  const v = chat()('high protein vegan dinner');
  assert.equal(v.intent, 'recipe_ideas'); assert.equal(v.state.food?.avoid?.diet ?? null, null);
  assert.deepEqual(chat()("i'm gluten free and vegetarian").state.food.avoid.other, []);
  const disc = chat()('i have a herniated disc');
  assert.equal(disc.intent, 'health_note'); assert.deepEqual(disc.state.moves.avoid, ['back']);
  for (const t of ['i have hypermobility', 'i have fibromyalgia', 'i have endometriosis', 'i have lupus', "i'm anemic"]) assert.equal(chat()(t).intent, 'health_note', t);
  const pu = chat()("i can't do a single push up");
  assert.equal(pu.intent, 'answer'); assert.ok(!pu.state.moves?.avoid?.length);
  for (const t of ['should i stretch before or after', 'i got a cramp in my calf', 'i ate out at an italian restaurant', 'had chipotle']) assert.equal(chat()(t).intent, 'answer', t);
  assert.match(chat()('played pickleball for an hour').replies[0], /Pickleball · 60 min/);
  const h = chat(); h('hello'); h('30'); h('done');
  assert.match(h('it was ok').replies[0], /Same level next time[\s\S]*Now back to my question/);
});

test('round 9: age is not minutes, beginners start easy, setup and style steps, sleep, water', async () => {
  const { keepHerNumbers } = await import('../src/understand.js');
  assert.equal(keepHerNumbers({ commands: ['55 min at home full body'] }, "i'm 55 and just starting"), null);
  assert.deepEqual(keepHerNumbers({ commands: ['30 min at home'] }, 'i am 30 and have 30 min'), { commands: ['30 min at home'] });
  const old = chat()("i'm 55 and just starting");
  assert.equal(old.intent, 'answer'); assert.equal(old.state.level, 1); assert.match(old.replies[0], /bones/);
  assert.equal(chat()("i want to start working out but i'm really out of shape").state.level, 1);
  let h = chat(); for (const t of ['hello', '20', 'done', '1', '3']) h(t);
  assert.match(h("5'4 135 30").replies[0], /how many days a week/);
  assert.equal(h('4').intent, 'onboard_body');
  h = chat(); h('meals'); assert.equal(h('reset food').intent, 'diet');
  h = chat(); h('meals'); assert.equal(h('swap lunch').intent, 'meal_swap');
  assert.deepEqual(chat()('how do i get a bigger butt').state.moves.more, ['glutes']);
  for (const t of ["i can't sleep", 'how much water should i drink']) assert.equal(chat()(t).intent, 'answer', t);
  h = chat(); h('20 min at home'); assert.equal(h("i'm at the park actually").intent, 'plan_where');
});

test('website examples added for rounds 4 to 9 all work', () => {
  const cases = [['ran a half marathon', 'move_log'], ['swam 20 laps', 'move_log'], ['played pickleball for an hour', 'move_log'], ["i'm new to working out", 'answer'],
    ["i'm 55 and just starting", 'answer'], ['quiet workout', 'moves'], ['i have a herniated disc', 'health_note'], ['i have endometriosis', 'health_note'], ["i'm anemic", 'health_note'],
    ['toned arms', 'moves'], ['a bigger butt', 'moves'], ['vegetarian but i eat fish', 'diet'], ['halal', 'diet'], ['kosher', 'diet'], ['a high protein vegan dinner', 'recipe_ideas'],
    ['vegan breakfast ideas', 'recipe_ideas'], ['dinner under 500 calories', 'recipe_ideas'], ['i had a sleeve of cookies', 'eatlog'], ['ran 3 miles and had a smoothie after', 'move_log+eatlog'],
    ['i want to gain weight', 'goal_set']];
  for (const [t, intent] of cases) assert.equal(chat()(t).intent, intent, t);
  for (const t of ["i'm at the park", 'at the gym', "i'm bored", 'something different']) { const h = chat(); h('20 min at home'); assert.match(h(t).intent, /^plan/, t); }
  const h = chat(); h('goal lose fat'); h("5'4\", 140 lb, 30");
  assert.equal(h('pace slower').intent, 'body_saved');
});

test('round 10: real reminder changes, my week, last night, each way, doctor, microwave, tendons', () => {
  let h = chat(); h('reminders on');
  const off = h('stop texting me in the morning');
  assert.equal(off.intent, 'reminders'); assert.equal(off.state.reminders.morning, null);
  assert.equal(chat()('what time is my reminder').intent, 'reminders');
  assert.match(chat()('went dancing last night for 2 hours').replies[0], /Logged for yesterday/);
  assert.match(chat()('biked to work 20 min each way').replies[0], /40 min/);
  const doc = chat()('my doctor said no exercise for 2 weeks');
  assert.equal(doc.intent, 'answer'); assert.doesNotMatch(doc.replies[0], /STRETCH/);
  assert.doesNotMatch(chat()('i only have a microwave').replies[0], /squat|jump/i);
  for (const t of ['i want to eat more protein', "i'm recovering from covid"]) assert.equal(chat()(t).intent, 'answer', t);
  for (const t of ['i have tendonitis in my elbow', 'i have carpal tunnel']) assert.equal(chat()(t).intent, 'health_note', t);
  assert.match(chat()("i'm going on vacation for a week, pause").replies[0], /REMINDERS OFF/);
});

test('round 11: no false saves, a limit can be forgotten, all check-ins off, missed periods', async () => {
  const { keepHerNumbers } = await import('../src/understand.js');
  assert.deepEqual(keepHerNumbers({ commands: ['workout 20 min at home full body', 'workout 7am'] }, 'i have a 20 minute break, remind me tomorrow too'), { commands: ['workout 20 min at home full body'] });
  assert.deepEqual(keepHerNumbers({ commands: ['workout 18:00'] }, 'remind me at 6pm'), { commands: ['workout 18:00'] });
  assert.equal(chat()('set my calories to 900').intent, 'custom_kcal_low');
  assert.equal(chat()('save my weight as 140').intent, 'weight_need');
  const h = chat(); h('bad knees');
  assert.deepEqual(h('forget my knees').state.moves.avoid, []);
  const off = chat()('turn off everything');
  assert.equal(off.intent, 'reminders'); assert.equal(off.state.reminders.on, false);
  for (const t of ['delete my workout from yesterday', "i've lost my period for 3 months"]) assert.equal(chat()(t).intent, 'answer', t);
  assert.equal(chat()('my period started yesterday').intent, 'cycle_set');
});

test('pregnancy: walks only, never a workout plan; after a birth: workouts once her doctor clears her', () => {
  for (const t of ['20 min at home', 'stretch', 'warm up', 'next workout', '30 min at the gym, legs', '15']) {
    const h = chat(); h("i'm pregnant");
    const r = h(t);
    assert.equal(r.intent, 'walk_only', t); assert.doesNotMatch(r.replies.join(' '), /🏋️|🧘|Warm up/, t);
  }
  assert.equal(chat()("i'm 7 months pregnant, 20 min at home").intent, 'moves');
  let h = chat(); h("i'm pregnant");
  assert.match(h('done').replies[0], /walked 30 min/);
  assert.equal(h('walked 30 min').intent, 'move_log');
  const rem = h('summary 9pm').state;
  assert.match(workoutReminderMessage(rem), /walk/); assert.doesNotMatch(workoutReminderMessage(rem), /30 min at home/);
  assert.doesNotMatch(morningMessage(rem), /30 min at home|STRETCH/);
  h = chat(); h('i just had a baby');
  assert.equal(h('15 min at home').intent, 'walk_only');
  assert.equal(h('my doctor cleared me').intent, 'moves');
  const p = h('15 min at home');
  assert.equal(p.intent, 'plan'); assert.doesNotMatch(p.replies[0], /crunch|plank|jump/i);
  h('bad knees'); assert.equal(h('20 min at home').intent, 'plan');
  assert.equal(chat()('had my baby 6 months ago and my doctor cleared me').state.moves.cleared, true);
  h = chat(); h("i'm pregnant"); h('not pregnant anymore');
  assert.equal(h('20 min at home').intent, 'plan');
});

test('pregnant: exercise questions go to her doctor or midwife', async () => {
  const { shouldUnderstand } = await import('../src/understand.js');
  const h = chat(); const st = h("i'm pregnant").state;
  assert.equal(shouldUnderstand('is it safe to do squats', st), false);
  assert.match(h('is it safe to do squats').replies[0], /doctor or midwife/);
  assert.equal(chat()("i'm 12 weeks pregnant").intent, 'moves');
  const c = chat(); c('i had a c-section 2 months ago');
  assert.equal(c("my doctor said i'm good to go").state.moves.cleared, true);
});

test('after a birth or while pregnant: no weight-loss pace or calorie target; cleared plus a workout sends it', () => {
  const h = chat();
  h('i just gave birth 3 weeks ago');
  assert.match(h('i want to lose 10 lbs').replies[0], /won't set a pace or a calorie cut/);
  assert.match(h('calories').replies[0], /won't set a calorie target/);
  const r = h('cleared by my doctor, 20 min at home');
  assert.match(r.intent, /^plan/);
  assert.match(r.replies[0], /start you gentle/);
  assert.equal(r.state.level, 1);
  assert.match(h('calories').intent, /onboard_body|body_target/); // cleared: targets are fine now
  const p = chat();
  p("i'm pregnant");
  assert.match(p('i want to lose weight').replies[0], /During pregnancy, losing weight isn't the goal/);
  assert.match(p('how many calories should i eat').replies[0], /won't set a calorie target/);
});

test('round 15: Chinese and stretching logs, reminders, the cuisine question, a kind word, questions', () => {
  const h = chat();
  h('skip');
  assert.match(h('今天练了30分钟腿').replies[0], /Logged: Strength · 30 min/);
  assert.match(h('i walked my dog for 40 min and did 10 min stretching').replies[0], /Walk · 40 min[\s\S]*Stretch · 10 min/);
  assert.match(h('also send me meals in the morning').replies[0], /Every morning at 8:00 am/);
  assert.match(h('only workout reminders').replies[0], /only workout reminders/);
  assert.match(h('is it bad that i ate a whole pizza').replies[0], /doesn't undo your progress/);
  assert.equal(h('is lifting safe').intent, 'unknown'); // the AI coach answers
  assert.equal(h('what did i do this week').intent, 'stats');
  const c = chat();
  c('skip');
  assert.equal(c('what should i eat for dinner').intent, 'onboard_style');
  const r = c('something with more protein');
  assert.doesNotMatch(r.replies.join('\n'), /Something With/);
});
