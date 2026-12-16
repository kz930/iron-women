// Workouts she does on her own and texts in: "ran 30 min", "did yoga for 45 minutes, 200 cal",
// "walked 8000 steps". Also the day-by-day history the progress page reads.

// Rough calories per kg per hour (MET values from the Compendium of Physical Activities).
const ACTIVITIES = [
  { type: 'Treadmill', met: 6, re: /\btreadmill\b/ },
  { type: 'Jump rope', met: 11, re: /\b(?:jump(?:ed|ing)? ?rope|skipping rope|skipped rope)\b/ },
  { type: 'Run', met: 9.8, re: /\b(ran|run|running|jog(?:ged|ging)?)\b/ },
  { type: 'Walk', met: 3.5, re: /\b(walk(?:ed|ing)?|steps)\b/ },
  { type: 'Hike', met: 6, re: /\bhik(?:e|ed|ing)\b/ },
  { type: 'Cycling', met: 7.5, re: /\b(bik(?:e|ed|ing)|cycl(?:e|ed|ing)|rode|exercise bike|stationary bike)\b/ },
  { type: 'Spin', met: 8.5, re: /\b(spin|peloton)\b/ },
  { type: 'Swim', met: 7, re: /\bsw(?:im|am|imming)\b/ },
  { type: 'Yoga', met: 2.8, re: /\byoga\b/ },
  { type: 'Pilates', met: 3, re: /\bpilates\b/ },
  { type: 'HIIT', met: 8, re: /\b(hiit|crossfit|bootcamp|circuit)\b/ },
  { type: 'Strength', met: 5, re: /\b(lift(?:ed|ing)?|weights?|strength|gym|leg day|upper body|lower body|squats|push-?ups|lunges|burpees|sit-?ups|abs|core)\b/ },
  { type: 'Dance', met: 5, re: /\b(danc(?:e|ed|ing)|zumba)\b/ },
  { type: 'Boxing', met: 9, re: /\b(box(?:ed|ing)|kickboxing)\b/ },
  { type: 'Rowing', met: 7, re: /\brow(?:ed|ing)\b|\brower\b|\browing machine\b/ },
  { type: 'Climbing', met: 8, re: /\b(climb(?:ed|ing)?|boulder(?:ed|ing)?)\b/ },
  { type: 'Stairs', met: 8, re: /\b(stairs|stair ?master|stair climber|stepper)\b/ },
  { type: 'Elliptical', met: 5, re: /\belliptical\b/ },
  { type: 'Tennis', met: 7, re: /\b(tennis|pickleball|badminton)\b/ },
  { type: 'Sports', met: 6.5, re: /\b(basketball|soccer|volleyball|football)\b/ },
];

// Minutes per km at an easy pace, for distances.
const PACE_MIN_PER_KM = { Treadmill: 8, Run: 6.5, Walk: 12, Hike: 15, Cycling: 3, Spin: 3, Swim: 25, Rowing: 5, Elliptical: 7 };

// It must sound done, not asked for: "I have 30 minutes, want legs" is a workout request.
const DONE_CUE = /\b(ran|jogged|jumped|skipped|walked|hiked|swam|biked|cycled|rode|rowed|danced|lifted|climbed|boxed|did|went|played|finished|completed|just|today i|this morning i|logged?)\b/;
const ASKING = /\?|\b(want|wanna|give me|can you|could you|plan|workout for|i have \d+|i've got \d+|i got \d+ ?min)\b/;

// Reps of a move she did on her own: "did 50 pushups", "100 squats and 30 sit-ups done".
const REP_MOVES = [
  ['push-ups', /push[- ]?ups?|pushups?|俯卧撑/, 3, 8],
  ['squats', /squats?|深蹲/, 3, 5],
  ['sit-ups', /sit[- ]?ups?|crunch(?:es)?|仰卧起坐|卷腹/, 3, 4],
  ['burpees', /burpees?|波比跳?/, 5, 8],
  ['lunges', /lunges?|弓步/, 3, 5],
  ['jumping jacks', /jumping jacks?|开合跳/, 1.5, 8],
  ['pull-ups', /pull[- ]?ups?|chin[- ]?ups?|引体向上/, 4, 8],
  ['dips', /dips?/, 3, 5],
  ['glute bridges', /(?:glute )?bridges?|hip thrusts?|臀桥/, 3, 4],
];
export function parseReps(t) {
  if (ASKING.test(t) || !(DONE_CUE.test(t) || /\bdone\b|做了|完成/.test(t))) return null;
  const sets = t.match(/(\d+)\s*(?:sets?|rounds?|组)\s*(?:of|x|×)?\s*/);
  const found = [];
  for (const [name, re, secPerRep, met] of REP_MOVES) {
    const m = t.match(new RegExp(`(\\d{1,4})\\s*(?:x\\s*)?(?:个|次)?\\s*(?:${re.source})`));
    if (m) found.push({ name, reps: Number(m[1]) * (sets && t.indexOf(sets[0]) < t.indexOf(m[0]) ? Number(sets[1]) : 1), secPerRep, met });
  }
  if (!found.length || found.some((f) => !(f.reps >= 1 && f.reps <= 2000))) return null;
  const minutes = Math.max(1, Math.round(found.reduce((s, f) => s + f.reps * f.secPerRep, 0) / 60));
  const met = Math.max(...found.map((f) => f.met));
  return { type: 'Strength', met, minutes, kcal: null, steps: null, reps: found.map((f) => `${f.reps} ${f.name}`).join(' + ') };
}

export function parseMove(t) {
  const reps = parseReps(t);
  if (reps && !/\b(min|mins|minutes?|hours?|hrs?)\b/.test(t)) return reps;
  if (ASKING.test(t) || !DONE_CUE.test(t)) return null;
  // "did a 5k" with no other word is a run; "walked 5k" is a walk.
  const act = ACTIVITIES.find((a) => a.re.test(t)) ?? (/\b(5k|10k)\b/.test(t) ? ACTIVITIES.find((a) => a.type === 'Run') : null);
  if (!act) return null;
  let minutes = null;
  const h = t.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?)\b(?:\s*(?:and\s*)?(\d+)\s*(?:m|min|mins|minutes?)\b)?/);
  const m = t.match(/(\d+)\s*(?:m|min|mins|minutes?)\b/);
  if (h) minutes = Math.round(Number(h[1]) * 60 + Number(h[2] ?? 0));
  else if (m) minutes = Number(m[1]);
  else if (/\b(?:an|one) hour and a half\b|\ban hour and 30\b/.test(t)) minutes = 90;
  else if (/\bhalf an hour\b|半小时/.test(t)) minutes = 30;
  else if (/\b(?:an|one) hour\b|一个?小时/.test(t)) minutes = 60;
  else if (/\btwo hours\b|两个?小时/.test(t)) minutes = 120;
  const steps = t.match(/(\d[\d,]*)\s*(?:k\s*)?steps\b/);
  let stepCount = null;
  if (steps) stepCount = Number(steps[1].replace(/,/g, '')) * (/\d\s*k\s*steps/.test(t) ? 1000 : 1);
  if (!minutes && stepCount) minutes = Math.round(stepCount / 100); // about 100 steps a minute
  // A distance ("walked 5k", "ran 3 miles", "5公里"): minutes at an easy, usual pace.
  const dist = !minutes && !stepCount && t.match(/(\d+(?:\.\d+)?)\s*(k|km|kms|kilometers?|kilometres?|mi|miles?|公里)(?![a-z])/);
  if (dist) {
    const km = Number(dist[1]) * (/^mi/.test(dist[2]) ? 1.6 : 1);
    minutes = Math.round(km * (PACE_MIN_PER_KM[act.type] ?? 10));
  }
  // She did it but didn't say how long ("ran", "went for a walk"): ask.
  if (minutes == null && t.split(/\s+/).length <= 6 && !/\d/.test(t)) return { type: act.type, met: act.met, minutes: null, kcal: null, steps: null, ...(/\byesterday\b|昨天/.test(t) ? { when: 'yesterday' } : {}) };
  if (!(minutes >= 1 && minutes <= 600)) return null;
  const cal = t.match(/(\d{2,4})\s*(?:cal|cals|kcal|calories)\b/);
  const kcal = cal && Number(cal[1]) <= 3000 ? Number(cal[1]) : null;
  return { type: act.type, met: act.met, minutes, kcal, steps: stepCount, ...(/\byesterday\b|昨天/.test(t) ? { when: 'yesterday' } : {}) };
}

export function estimateKcal({ met, minutes }, weightKg) {
  const kg = weightKg >= 30 && weightKg <= 250 ? weightKg : 65;
  return Math.round(met * kg * (minutes / 60));
}

// ---------- Day-by-day history (92 days)
export const KEEP_DAYS = 92;

export function dayRecord(state, date) {
  const days = (state.days ??= {});
  const d = (days[date] ??= { workouts: [], food: [] });
  const keys = Object.keys(days).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete days[k];
  return d;
}

export function recordWorkout(state, date, w) {
  const d = dayRecord(state, date);
  d.workouts.push(w);
  d.workouts = d.workouts.slice(-20);
}

export function recordFood(state, date, entries) {
  const d = dayRecord(state, date);
  d.food.push(...entries);
  d.food = d.food.slice(-40);
}

export function undoFood(state, date) {
  state.days?.[date]?.food?.pop();
}

export function movedToday(state, date) {
  return state.days?.[date]?.workouts ?? [];
}

export function guessMeal(t) {
  return t.match(/\b(breakfast|lunch|dinner|snack|dessert)\b/)?.[1] ?? (/甜点|甜品/.test(t) ? 'dessert' : /早餐|早饭/.test(t) ? 'breakfast' : /午餐|午饭/.test(t) ? 'lunch' : /晚餐|晚饭/.test(t) ? 'dinner' : /零食|宵夜|夜宵/.test(t) ? 'snack' : null);
}
