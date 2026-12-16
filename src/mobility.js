// Warm-ups, cool-downs and yoga & stretch sessions. Pure data and functions: no I/O. All bodyweight.
// A warm-up and a cool-down match the body part trained. A yoga & stretch session is a list of
// holds the workout page times like any hold, with a short pause to move between poses.

// How to do each one, for the workout page. cue: a short hint for iMessage.
export const MOBILITY_INFO = {
  'March in place': { muscles: 'Whole body', cue: 'lift your knees, swing your arms', steps: ['Stand tall and march, lifting each knee to hip height if you can.', 'Swing your arms with each step.', 'Breathe easy and go a little faster near the end.'], mistake: 'Slouching. Keep your chest up.' },
  'Arm circles': { muscles: 'Shoulders', cue: 'small circles, then bigger', steps: ['Hold your arms out to the sides at shoulder height.', 'Make small circles forward, slowly growing bigger.', 'Halfway through, switch to circles backward.'], mistake: 'Shrugging. Keep your shoulders down away from your ears.' },
  'Hip circles': { muscles: 'Hips, lower back', cue: 'hands on hips, draw big circles', steps: ['Stand with feet hip-width apart, hands on your hips.', 'Move your hips in a big slow circle.', 'Halfway through, switch direction.'], mistake: 'Moving your shoulders. Let only your hips move.' },
  'Leg swings (each side)': { muscles: 'Hips, hamstrings', cue: 'hold a wall, swing one leg', steps: ['Hold a wall or chair for balance.', 'Swing one leg forward and back, letting it get a little higher each time.', 'Switch legs halfway.'], mistake: 'Kicking hard. Keep the swing relaxed and controlled.' },
  'Slow half squats': { muscles: 'Legs, glutes', cue: 'easy squats, halfway down', steps: ['Stand with feet shoulder-width apart.', 'Bend your knees and push your hips back halfway down.', 'Stand up slowly. Keep it easy: this is to warm up.'], mistake: 'Going deep too soon. Half depth is enough for now.' },
  'Cat-cow': { muscles: 'Spine, back', cue: 'on hands and knees, round then arch', steps: ['Start on hands and knees, wrists under shoulders, knees under hips.', 'Breathe in and let your belly drop as you look up (cow).', 'Breathe out and round your back up toward the ceiling (cat).'], mistake: 'Rushing. Move with your breath.' },
  'Wall push-ups': { muscles: 'Chest, shoulders', cue: 'hands on a wall, easy push-ups', steps: ['Stand an arm\'s length from a wall, hands flat on it at chest height.', 'Bend your elbows to bring your chest toward the wall.', 'Push back to the start.'], mistake: 'Hips sagging. Keep your body in a straight line.' },
  'Torso twists': { muscles: 'Core, back', cue: 'turn side to side, arms loose', steps: ['Stand with feet hip-width apart, arms relaxed.', 'Turn your upper body to one side, letting your arms swing.', 'Turn to the other side. Keep your hips facing forward.'], mistake: 'Twisting your knees. Keep your feet planted.' },
  'Standing quad stretch (each side)': { muscles: 'Front of the thigh', cue: 'hold one foot behind you', steps: ['Hold a wall or chair for balance.', 'Bend one knee and hold that foot behind you.', 'Keep your knees side by side and stand tall. Switch sides.'], mistake: 'Arching your back. Tuck your hips slightly.' },
  'Hamstring stretch (each side)': { muscles: 'Back of the thigh', cue: 'heel forward, hinge at the hips', steps: ['Put one heel forward, toes up, front leg straight.', 'Bend the back knee and hinge forward from your hips.', 'Stop when you feel a gentle stretch. Switch sides.'], mistake: 'Rounding your back. Lead with your chest.' },
  'Figure-4 glute stretch (each side)': { muscles: 'Glutes, hips', cue: 'ankle on knee, pull in', steps: ['Lie on your back with knees bent.', 'Cross one ankle over the other knee.', 'Pull the bottom leg toward you until you feel it in your glute. Switch sides.'], mistake: 'Lifting your head. Keep your head and shoulders down.' },
  "Child's pose": { muscles: 'Back, hips', cue: 'knees wide, sit back, arms long', steps: ['Kneel with knees wide and big toes touching.', 'Sit your hips back toward your heels.', 'Walk your hands forward and rest your forehead down. Breathe slowly.'], mistake: 'Forcing it. Put a pillow under your hips if it is tight.' },
  'Chest opener stretch': { muscles: 'Chest, shoulders', cue: 'hands behind you, open the chest', steps: ['Stand tall and clasp your hands behind your back.', 'Straighten your arms and gently lift them.', 'Open your chest and look slightly up.'], mistake: 'Leaning forward. Stay tall.' },
  'Cross-body shoulder stretch (each side)': { muscles: 'Shoulders, upper back', cue: 'pull one arm across your chest', steps: ['Bring one arm straight across your chest.', 'Hold it with the other arm above the elbow.', 'Gently pull it closer. Switch sides.'], mistake: 'Raising your shoulder. Keep it down.' },
  'Triceps stretch (each side)': { muscles: 'Back of the arm', cue: 'hand behind your head, press the elbow', steps: ['Reach one hand up, then bend it down behind your head.', 'Hold that elbow with your other hand.', 'Gently press it back. Switch sides.'], mistake: 'Pushing your head forward. Keep it tall.' },
  'Cobra stretch': { muscles: 'Belly, front of the body', cue: 'lie on your belly, lift your chest', steps: ['Lie on your belly, hands under your shoulders.', 'Press gently to lift your chest, elbows slightly bent.', 'Keep your hips down and shoulders relaxed.'], mistake: 'Pinching your lower back. Only go as high as feels good.' },
  'Lying spinal twist (each side)': { muscles: 'Back, hips', cue: 'knees to one side, look the other way', steps: ['Lie on your back and hug your knees in.', 'Let both knees fall to one side, arms out wide.', 'Turn your head the other way. Switch sides.'], mistake: 'Lifting a shoulder. Keep both shoulders down.' },
  'Knees-to-chest hug': { muscles: 'Lower back', cue: 'lie down, hug your knees', steps: ['Lie on your back.', 'Hug both knees to your chest.', 'Rock gently side to side if it feels good.'], mistake: 'Tensing your neck. Rest your head down.' },
  'Downward dog': { muscles: 'Hamstrings, calves, shoulders', cue: 'hips up, make an upside-down V', steps: ['Start on hands and knees.', 'Tuck your toes and lift your hips up and back into an upside-down V.', 'Bend your knees as much as you need. Press the floor away.'], mistake: 'Rounding your back. Bend your knees to keep it long.' },
  'Low lunge (each side)': { muscles: 'Hips, front of the thigh', cue: 'one knee down, hips forward', steps: ['Step one foot forward and lower the back knee to the floor.', 'Put your hands on your front knee or reach up.', 'Gently shift your hips forward. Switch sides.'], mistake: 'Front knee past your toes. Step the foot further forward.' },
  'Pigeon pose (each side)': { muscles: 'Glutes, hips', cue: 'one shin forward, lean over it', steps: ['From hands and knees, bring one knee forward behind that wrist.', 'Slide the other leg straight back.', 'Lean forward over the front leg as far as is comfortable. Switch sides.'], mistake: 'Twisting your knee. Use the figure-4 stretch on your back instead if it hurts.' },
  'Butterfly stretch': { muscles: 'Inner thighs, hips', cue: 'soles together, knees out', steps: ['Sit and put the soles of your feet together.', 'Let your knees fall out to the sides.', 'Sit tall and lean forward a little.'], mistake: 'Pushing your knees down. Let gravity do it.' },
  'Seated forward fold': { muscles: 'Hamstrings, back', cue: 'legs long, reach for your feet', steps: ['Sit with legs straight out in front.', 'Sit tall, then hinge forward from your hips.', 'Hold your shins or feet. Bend your knees if you need to.'], mistake: 'Pulling hard. Relax into it with each breath out.' },
  'Warrior II (each side)': { muscles: 'Legs, hips', cue: 'wide stance, front knee bent, arms out', steps: ['Step your feet wide, front toes forward, back foot turned in.', 'Bend the front knee over the ankle.', 'Reach your arms out and look past your front hand. Switch sides.'], mistake: 'Front knee falling in. Keep it over your middle toes.' },
  'Tree pose (each side)': { muscles: 'Balance, legs', cue: 'foot on your calf or thigh, stand tall', steps: ['Stand on one leg.', 'Put the other foot on your ankle, calf or inner thigh (not the knee).', 'Hands at your chest or up high. Switch sides.'], mistake: 'Foot on the knee. Place it above or below.' },
  'Thread the needle (each side)': { muscles: 'Upper back, shoulders', cue: 'on hands and knees, slide one arm under', steps: ['Start on hands and knees.', 'Slide one arm under your chest, resting that shoulder and cheek down.', 'Breathe into your upper back. Switch sides.'], mistake: 'Sitting back too far. Keep your hips over your knees.' },
  'Bridge pose': { muscles: 'Glutes, front of the hips', cue: 'lie down, lift your hips and hold', steps: ['Lie on your back, knees bent, feet flat.', 'Lift your hips and hold, arms by your sides.', 'Lower slowly.'], mistake: 'Squeezing your neck. Keep your weight on your shoulders and feet.' },
  'Legs up the wall': { muscles: 'Rest', cue: 'lie down, legs resting on a wall', steps: ['Sit sideways next to a wall, then lie back and swing your legs up it.', 'Rest your arms by your sides.', 'Close your eyes and breathe slowly.'], mistake: 'Hips far from the wall. Scoot closer until it feels easy.' },
  'Rest and breathe': { muscles: 'Rest', cue: 'lie still, slow breaths', steps: ['Lie on your back, arms by your sides.', 'Let your whole body go heavy.', 'Breathe in for 4, out for 6.'], mistake: 'Hurrying up. Stay for the whole time.' },
};

export const MOBILITY_ZH = {
  'March in place': '原地踏步', 'Arm circles': '手臂绕圈', 'Hip circles': '髋部绕圈', 'Leg swings (each side)': '摆腿（每边）',
  'Slow half squats': '慢速半蹲', 'Cat-cow': '猫牛式', 'Wall push-ups': '扶墙俯卧撑', 'Torso twists': '转体',
  'Standing quad stretch (each side)': '站姿大腿前侧拉伸（每边）', 'Hamstring stretch (each side)': '大腿后侧拉伸（每边）',
  'Figure-4 glute stretch (each side)': '4字臀部拉伸（每边）', "Child's pose": '婴儿式', 'Chest opener stretch': '扩胸拉伸',
  'Cross-body shoulder stretch (each side)': '手臂交叉肩部拉伸（每边）', 'Triceps stretch (each side)': '手臂后侧拉伸（每边）',
  'Cobra stretch': '眼镜蛇式', 'Lying spinal twist (each side)': '仰卧扭转（每边）', 'Knees-to-chest hug': '抱膝放松',
  'Downward dog': '下犬式', 'Low lunge (each side)': '低弓步（每边）', 'Pigeon pose (each side)': '鸽子式（每边）',
  'Butterfly stretch': '蝴蝶式', 'Seated forward fold': '坐姿前屈', 'Warrior II (each side)': '战士二式（每边）',
  'Tree pose (each side)': '树式（每边）', 'Thread the needle (each side)': '穿针式（每边）', 'Bridge pose': '桥式',
  'Legs up the wall': '靠墙抬腿', 'Glute bridges': '臀桥', 'Rest and breathe': '躺下深呼吸',
};

// Warm-up and cool-down for each kind of day: [name, seconds]. About 3 minutes each.
const WARMUP = {
  lower: [['March in place', 45], ['Leg swings (each side)', 40], ['Hip circles', 30], ['Slow half squats', 45]],
  upper: [['March in place', 45], ['Arm circles', 40], ['Cat-cow', 40], ['Wall push-ups', 40]],
  full: [['March in place', 45], ['Arm circles', 30], ['Hip circles', 30], ['Slow half squats', 40]],
  core: [['March in place', 45], ['Cat-cow', 40], ['Hip circles', 30], ['Torso twists', 40]],
};
const COOLDOWN = {
  lower: [['Standing quad stretch (each side)', 30], ['Hamstring stretch (each side)', 30], ['Figure-4 glute stretch (each side)', 30], ["Child's pose", 45]],
  upper: [['Chest opener stretch', 30], ['Cross-body shoulder stretch (each side)', 30], ['Triceps stretch (each side)', 30], ["Child's pose", 45]],
  full: [['Hamstring stretch (each side)', 30], ['Figure-4 glute stretch (each side)', 30], ['Chest opener stretch', 30], ["Child's pose", 45]],
  core: [['Cobra stretch', 30], ['Lying spinal twist (each side)', 30], ['Knees-to-chest hug', 30], ["Child's pose", 45]],
};
const DAY = { full: 'full', lower: 'lower', upper: 'upper', back: 'upper', arms: 'upper', core: 'core' };
// Poses that press on a sore spot: swapped out when she said "bad knees", "bad wrists" or "bad back".
const HARD_ON = {
  knees: /child's pose|low lunge|pigeon|cat-cow|thread the needle|half squats/i,
  wrists: /cat-cow|downward dog|wall push-ups|thread the needle/i,
  back: /cobra/i,
  shoulders: /wall push-ups|downward dog|thread the needle/i,
  neck: /cobra/i,
  hips: /pigeon|low lunge|leg swings|figure-4/i,
  ankles: /leg swings|half squats|low lunge/i,
  pregnancy: /cobra|spinal twist|torso twists|sphinx|bridge|knees-to-chest|legs up the wall|rest and breathe/i, // no lying flat on the back for long
  postpartum: /cobra|spinal twist/i,
  diastasis: /cobra|spinal twist|torso twists|knees-to-chest/i,
  // "no floor work": anything done lying, kneeling or sitting on the floor.
  'floor moves': /child's pose|cat-cow|cobra|spinal twist|knees-to-chest|figure-4|bridge|thread the needle|pigeon|butterfly|seated|downward dog|low lunge|legs up the wall|rest and breathe|sphinx/i,
};
// Standing stand-ins when she can't get on the floor.
const FLOOR_SWAP = { "Child's pose": 'Chest opener stretch', 'Cat-cow': 'Torso twists', 'Cobra stretch': 'Chest opener stretch', 'Lying spinal twist (each side)': 'Torso twists',
  'Knees-to-chest hug': 'Standing quad stretch (each side)', 'Figure-4 glute stretch (each side)': 'Standing quad stretch (each side)', 'Glute bridges': 'Slow half squats' };
const STANDING_FLOW = [
  ['March in place', 40], ['Arm circles', 30], ['Torso twists', 40], ['Hip circles', 30], ['Warrior II (each side)', 30], ['Tree pose (each side)', 30],
  ['Hamstring stretch (each side)', 30], ['Standing quad stretch (each side)', 30], ['Chest opener stretch', 30], ['Cross-body shoulder stretch (each side)', 30], ['Triceps stretch (each side)', 30], ['Leg swings (each side)', 30],
];
const noFloor = (prefs) => (prefs?.avoid ?? []).includes('floor moves');
const SAFE_SWAP = { 'Leg swings (each side)': 'March in place', 'Figure-4 glute stretch (each side)': 'Knees-to-chest hug', 'Slow half squats': 'Glute bridges', "Child's pose": 'Knees-to-chest hug', 'Cat-cow': 'Torso twists', 'Wall push-ups': 'Arm circles', 'Cobra stretch': 'Knees-to-chest hug' };
const hardOn = (prefs, name) => (prefs?.avoid ?? []).some((k) => HARD_ON[k]?.test(name));

function fit(list, prefs) {
  const out = [];
  for (const [name, sec] of list) {
    const swap = hardOn(prefs, name) ? (noFloor(prefs) && FLOOR_SWAP[name]) || SAFE_SWAP[name] : name;
    if (swap && !hardOn(prefs, swap) && !out.some((x) => x.name === swap)) out.push({ name: swap, sec });
  }
  return out;
}
// A workout of 15 minutes or less gets a short warm-up and cool-down: 2 moves, at most 30 sec each.
const shorten = (list, minutes) => (minutes != null && minutes <= 15 ? list.slice(0, 2).map((x) => ({ ...x, sec: Math.min(x.sec, 30) })) : list);
export const warmupFor = (focus, prefs, minutes) => shorten(fit(WARMUP[DAY[focus] ?? 'full'], prefs), minutes);
export const cooldownFor = (focus, prefs, minutes) => shorten(fit(COOLDOWN[DAY[focus] ?? 'full'], prefs), minutes);
// How long a warm-up or cool-down takes, in whole minutes (a move done on each side counts twice).
export const mobMinutes = (list) => Math.max(1, Math.round(list.reduce((t, x) => t + x.sec * (/\(each side\)/.test(x.name) ? 2 : 1), 0) / 60));

// Yoga & stretch, in the order they are done: standing, then down to the floor, then rest.
// keep: always in. The others are added for longer sessions, in this order of priority.
const FLOW = [
  { name: 'March in place', sec: 40, keep: true },
  { name: 'Cat-cow', sec: 45, keep: true },
  { name: 'Warrior II (each side)', sec: 30, rank: 4 },
  { name: 'Tree pose (each side)', sec: 30, rank: 7 },
  { name: 'Downward dog', sec: 45, rank: 1 },
  { name: 'Low lunge (each side)', sec: 30, rank: 2 },
  { name: 'Thread the needle (each side)', sec: 30, rank: 8 },
  { name: 'Pigeon pose (each side)', sec: 40, rank: 6 },
  { name: 'Butterfly stretch', sec: 45, rank: 5 },
  { name: 'Seated forward fold', sec: 45, rank: 3 },
  { name: 'Cobra stretch', sec: 30, rank: 9 },
  { name: 'Bridge pose', sec: 30, rank: 10 },
  { name: 'Lying spinal twist (each side)', sec: 30, keep: true },
  { name: "Child's pose", sec: 60, keep: true },
  { name: 'Legs up the wall', sec: 90, rank: 11 },
  { name: 'Rest and breathe', sec: 60, keep: true },
];
const each = (name) => /\(each side\)/.test(name);
const flowSec = (p, longer) => (each(p.name) ? 2 : 1) * (longer ? Math.round(p.sec * 1.5) : p.sec) + (each(p.name) ? 20 : 10);

// A yoga & stretch session that fills about `minutes`, without poses that press on a sore spot.
export function buildFlow({ minutes = 15, prefs = null } = {}) {
  const m = Math.max(10, Math.min(60, minutes));
  const longer = m >= 30; // longer sessions hold each pose longer
  if (noFloor(prefs)) return standingFlow(m, longer, prefs);
  const ok = FLOW.filter((p) => !hardOn(prefs, p.name));
  const kept = new Set(ok.filter((p) => p.keep));
  let total = [...kept].reduce((t, p) => t + flowSec(p, longer), 0);
  for (const p of ok.filter((x) => !x.keep).sort((a, b) => a.rank - b.rank)) {
    if (total + flowSec(p, longer) > m * 60) continue;
    kept.add(p); total += flowSec(p, longer);
  }
  // Swapped-out poses: a gentle stand-in so a session never gets too short.
  if (hardOn(prefs, "Child's pose")) { kept.add({ name: 'Knees-to-chest hug', sec: 60 }); }
  if (hardOn(prefs, 'Cat-cow')) { kept.add({ name: 'Torso twists', sec: 40 }); }
  // A stand-in goes where the pose it replaces would have been.
  const at = { 'Torso twists': 'Cat-cow', 'Knees-to-chest hug': "Child's pose" };
  const rank = (n) => FLOW.findIndex((p) => p.name === (at[n] ?? n));
  const list = [...kept].sort((a, b) => rank(a.name) - rank(b.name));
  return {
    kind: 'flow', minutes: m, equipment: 'bodyweight', focus: 'flow', level: null, goal: null,
    exercises: list.map((p) => {
      const sec = longer ? Math.round(p.sec * 1.5 / 5) * 5 : p.sec;
      return { name: p.name, dose: `${each(p.name) ? 2 : 1} × ${sec}s` };
    }),
  };
}

// "20 min yoga", "stretch", "拉伸", "瑜伽": a yoga & stretch session.
export const FLOW_WORDS = /\b(?:yoga|stretch|stretches|stretching|mobility|flexibility)\b|瑜伽|拉伸|伸展/;

// Yoga & stretch all on your feet, for "no floor work". Goes round the list again for long sessions.
function standingFlow(m, longer, prefs) {
  const ok = STANDING_FLOW.filter(([name]) => !hardOn(prefs, name)).map(([name, sec]) => ({ name, sec }));
  const list = [];
  let total = 0;
  for (const p of ok) {
    if (total + flowSec(p, longer) > m * 60) break;
    list.push(p); total += flowSec(p, longer);
  }
  // Longer sessions: hold each pose for a second round instead of adding floor poses.
  const rounds = Math.max(1, Math.min(3, Math.floor((m * 60) / Math.max(1, total))));
  return {
    kind: 'flow', minutes: m, equipment: 'bodyweight', focus: 'flow', level: null, goal: null,
    exercises: list.map((p) => {
      const sec = longer ? Math.round(p.sec * 1.5 / 5) * 5 : p.sec;
      return { name: p.name, dose: `${rounds * (each(p.name) ? 2 : 1)} × ${sec}s` };
    }),
  };
}
