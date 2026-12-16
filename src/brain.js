import { fixTypos } from './typos.js';
import { foodSafety } from './foodSafety.js';
import { healthNote } from './health.js';
import { quickAnswer } from './answers.js';
import { moveKeyFor, parseMovePrefs, mergeMovePrefs, avoids, likes, hasMovePrefs, describeMovePrefs, MOVE_HINT, STRENGTHEN, areaWord, SORE, LIFE_STAGE } from './movePrefs.js';
import { infoFor, howToMove } from './exercises.js';
import { warmupFor, cooldownFor, mobMinutes, buildFlow, FLOW_WORDS } from './mobility.js';
import {
  parsePantry, parseDiet, describeAvoid, unusedAvoids, recipesFromPantry, formatRecipe,
  mealPlan, mealAlternatives, mealReroll, formatMealPlan, recipeById, groceryList, groceryData, plansForDays, MEALS, parseStyles, describeStyles, parseOtherStyle, labelOf, suggestRecipes } from './food.js';
import { parseEatOut, describeItem } from './eatout.js';
import { builtInIdeas, splitHaveLacking, formatIdeas, formatPick } from './fridge.js';
import { parseMove, splitMoves, estimateKcal, recordWorkout, movedToday } from './moves.js';
import { parsePeriodStart, parseCycleLength, cyclePhase, cycleReport, phaseLine, CYCLE_NOTE, CYCLE_HOW, DEFAULT_LEN, parsePeriodEnd, daysBetween } from './cycle.js';
import { fullBodyStats, parseBody, computeTargets, formatTargets, describeMissing, parsePace, parseCustomKcal, PACES, KCAL_MIN, KCAL_MAX } from './body.js';
import {
  localTime, fmtClock, parseClock, parseZone, ZONE_NAMES, reminderState, handleFoodLog, logTotals, todaysLog,
} from './daily.js';

// Iron Women coach brain: pure, deterministic, no network.
// handle(state, text, opts) -> { state, replies, intent }

const LIB = {
  bodyweight: {
    lower: [
      ['Bodyweight squats', 'reps'],
      ['Reverse lunges (each leg)', 'reps'],
      ['Glute bridges', 'reps'],
      ['Wall sit', 'hold'],
      ['Step-ups on a sturdy chair (each leg)', 'reps'],
      ['Single-leg glute bridges (each leg)', 'reps'],
    ],
    back: [
      ['Superman pulls', 'reps'],
      ['Reverse snow angels', 'reps'],
      ['Prone Y-T raises', 'reps'],
      ['Bird dogs (each side)', 'reps'],
    ],
    arms: [
      ['Push-ups (knees or incline is fine)', 'reps'],
      ['Chair triceps dips', 'reps'],
      ['Pike push-ups', 'reps'],
      ['Plank shoulder taps (each side)', 'reps'],
    ],
    core: [
      ['Plank', 'hold'],
      ['Dead bugs', 'reps'],
      ['Bicycle crunches', 'reps'],
      ['Side plank (each side)', 'hold'],
    ],
  },
  dumbbells: {
    lower: [
      ['Goblet squats', 'reps'],
      ['Dumbbell Romanian deadlifts', 'reps'],
      ['Dumbbell reverse lunges (each leg)', 'reps'],
      ['Dumbbell hip thrusts', 'reps'],
    ],
    back: [
      ['Dumbbell rows (each arm)', 'reps'],
      ['Dumbbell bent-over rows (both arms)', 'reps'],
      ['Dumbbell reverse flyes', 'reps'],
    ],
    arms: [
      ['Dumbbell shoulder press', 'reps'],
      ['Dumbbell floor press', 'reps'],
      ['Dumbbell biceps curls', 'reps'],
      ['Dumbbell triceps kickbacks', 'reps'],
    ],
    core: [
      ['Weighted Russian twists', 'reps'],
      ['Suitcase carry (each side, 30 steps)', 'reps'],
    ],
  },
  bands: {
    lower: [
      ['Banded squats', 'reps'],
      ['Banded glute bridges', 'reps'],
      ['Lateral band walks (each way)', 'reps'],
    ],
    back: [
      ['Band rows', 'reps'],
      ['Band pull-aparts', 'reps'],
      ['Band face pulls', 'reps'],
      ['Band lat pulldowns', 'reps'],
    ],
    arms: [
      ['Band chest press', 'reps'],
      ['Band overhead press', 'reps'],
      ['Band biceps curls', 'reps'],
    ],
    core: [['Band Pallof press (each side)', 'reps']],
  },
  gym: {
    lower: [
      ['Leg press', 'reps'],
      ['Romanian deadlifts', 'reps'],
      ['Hip thrusts', 'reps'],
      ['Walking lunges (each leg)', 'reps'],
    ],
    back: [
      ['Lat pulldown', 'reps'],
      ['Seated cable row', 'reps'],
      ['Cable face pulls', 'reps'],
      ['Assisted pull-ups', 'reps'],
    ],
    arms: [
      ['Dumbbell bench press', 'reps'],
      ['Machine shoulder press', 'reps'],
      ['Cable triceps pushdowns', 'reps'],
    ],
    core: [
      ['Cable woodchops (each side)', 'reps'],
      ['Hanging knee raises', 'reps'],
    ],
  },
};

export const EQUIPMENT_LABEL = {
  bodyweight: 'no equipment',
  dumbbells: 'dumbbells',
  bands: 'bands',
  gym: 'gym',
};
// After one body part, the next workout trains another.
const NEXT_FOCUS = { lower: 'upper', upper: 'lower', back: 'arms', arms: 'lower', core: 'full', full: 'lower' };
export const FOCUS_LABEL = {
  full: 'Full-body', lower: 'Legs & glutes', upper: 'Upper-body', core: 'Core',
  back: 'Back & posture', arms: 'Chest, shoulders & arms',
};
// Which muscle group each slot draws from. back = pulling moves, arms = pushing moves + arms.
const PATTERNS = {
  full: ['lower', 'back', 'core', 'lower', 'arms', 'core'],
  lower: ['lower', 'lower', 'core', 'lower', 'lower', 'lower'],
  upper: ['back', 'arms', 'core', 'back', 'arms', 'back'],
  back: ['back', 'back', 'core', 'back', 'back', 'core'],
  arms: ['arms', 'arms', 'core', 'arms', 'arms', 'core'],
  core: ['core', 'core', 'lower', 'core', 'core', 'back'],
};

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;

export function newState() {
  return { level: 2, streak: 0, total: 0, lastDate: null, active: null, pending: null, optedOut: false };
}

export function dateKey(now, tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fourty: 40,
  fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

// "thirty" -> "30", "forty-five" / "forty five" -> "45"
function wordsToDigits(t) {
  return t
    .replace(/\b(twenty|thirty|forty|fourty|fifty|sixty|seventy|eighty)[\s-](one|two|three|four|five|six|seven|eight|nine)\b/g,
      (_, tens, ones) => String(NUMBER_WORDS[tens] + NUMBER_WORDS[ones]))
    .replace(new RegExp(`\\b(${Object.keys(NUMBER_WORDS).join('|')})\\b`, 'g'), (w) => String(NUMBER_WORDS[w]));
}

// Where she is and whether she said "no equipment". Home uses what she has at home; away or "no weights" is bodyweight.
const NO_KIT = /no equipment|no gear|nothing|body ?weight|no weights|no dumbbells|(?:don'?t|do not|dont) have (?:any |my )?(?:weights|dumbbells|bands|equipment)|without (?:weights|equipment|dumbbells)|没(?:有)?(?:器械|哑铃)|徒手|不用器械/;
const HOME = /\bhome\b|\bhouse\b|\bliving room\b|在家|家里/;
const AWAY = /hotel|\bpark\b|outside|outdoors|\bdorm\b|travel\w*|\btrip\b|office|\bat work\b|酒店|公园|外面|户外|出差|宿舍|办公室/;
export function parsePlace(text) {
  const t = String(text ?? '').toLowerCase();
  return { noKit: NO_KIT.test(t), place: AWAY.test(t) ? 'away' : HOME.test(t) ? 'home' : null };
}
const KIT_LABEL = { dumbbells: 'dumbbells', bands: 'bands' };
const KIT_WORD = /dumb+ ?bells?|\bweights?\b|kettlebells?|\bbands?\b|equipment|哑铃|壶铃|弹力带|阻力带|器械/;
const KIT_GONE = /\b(?:anymore|any more|no longer|gone|gave (?:away|them|it)|give (?:away|them)|sold|lost|got rid|get rid|threw|throw|left (?:my|them|it|the)|broke|broken|returned|moved out)\b|(?:don'?t|do not|doesn'?t) have (?:my |any |the )?(?:dumb|weight|band|kettle|equipment)|没有?(?:哑铃|壶铃|弹力带|器械)了|(?:哑铃|壶铃|弹力带|器械)(?:没了|不要了|卖了|送人了?|丢了|扔了|坏了|不见了)|不再有|已经没有|卖了|送人|丢了|扔了/;
const KIT_TODAY = /\btoday\b|\btonight\b|this (?:week|time|morning|evening)|\bright now\b|hotel|trip|travel|今天|今晚|这次|这周|出差|酒店/;

export function parseRequest(text) {
  const t = wordsToDigits(text.toLowerCase());
  let minutes = null;
  const m = t.match(/(\d{1,3})\s*-?\s*(?:min|mins|minute|minutes|m)\b/) ?? t.match(/(\d{1,3})\s*(?:分钟|分)/);
  const h = t.match(/(\d(?:\.\d)?)\s*(?:h|hr|hrs|hour|hours)\b/);
  if (/\b(an|1) (hour|hr) and a half\b/.test(t)) minutes = 90;
  else if (m) minutes = Number(m[1]);
  else if (h) minutes = Math.round(Number(h[1]) * 60);
  else if (/half (an )?hour/.test(t)) minutes = 30;
  else if (/\b(an|one) hour\b/.test(t)) minutes = 60;
  else if (/^\s*\d{1,3}\s*$/.test(t)) minutes = Number(t.trim());
  // "gym 45", "legs 25 home": a bare 10 to 90 next to workout words is the minutes.
  else if (/\b(?:gym|home|legs?|arms?|upper|lower|full|core|abs|glutes?|booty|back|bands?|dumbbells?|workout|yoga|stretch|hotel|park)\b|健身房|在家|练/.test(t)) {
    const bare = t.match(/(?:^|\s)(\d{2})(?=\s|$|[.!])/);
    if (bare && Number(bare[1]) >= 10 && Number(bare[1]) <= 90 && !/\b(?:lbs?|kgs?|pounds|reps?|times|x)\b/.test(t)) minutes = Number(bare[1]);
  }

  let equipment = null;
  if (NO_KIT.test(t)) equipment = 'bodyweight'; // "no weights" first, so "weights" does not mean dumbbells
  else if (/\bgym\b|machines?|barbell|cable|健身房/.test(t)) equipment = 'gym';
  else if (/dumb+ ?bells?|\bdbs?\b|\bweights\b|kettlebell|哑铃|壶铃/.test(t)) equipment = 'dumbbells';
  else if (/\bbands?\b|resistance band|弹力带|阻力带/.test(t)) equipment = 'bands';
  else if (HOME.test(t) || AWAY.test(t)) equipment = 'bodyweight';

  let focus = null;
  if (/\bfull[- ]?body\b|\bfull\b(?=\s*(?:\d|$|workout|session|routine))|^full$|\btotal[- ]?body\b|\bwhole[- ]?body\b|\beverything\b|\ball over\b|全身/.test(t)) focus = 'full';
  else if (/\bback\b|\blats?\b|posture|背部|练背|后背/.test(t)) focus = 'back'; // before legs, so "lower back" is a back day
  else if (/\blegs?\b|\blower(?:[- ]?body)?\b(?!\s+(?:my|blood|cholesterol|stress|calories|sugar|weight))|\bglutes?\b|\bbooty\b|\bbutt\b|\bthighs?\b|腿|臀|下半身/.test(t)) focus = 'lower';
  else if (/upper|上半身|上肢/.test(t)) focus = 'upper';
  else if (/\barms?\b|\bchest\b|\bshoulders?\b|\btriceps?\b|\bbiceps?\b|\bpush(?:[- ]?ups?)?\b|手臂|胳膊|肩|胸/.test(t)) focus = 'arms';
  else if (/\bcore\b|\babs?\b|\bstomach\b|\bbelly\b|核心|腹|肚子/.test(t)) focus = 'core';

  return { minutes, equipment, focus };
}

const CARDIO = [
  ['Jumping jacks', 'hold'],
  ['Mountain climbers', 'hold'],
  ['High knees', 'hold'],
  ['Fast step-ups (alternating)', 'hold'],
];

export const GOALS = {
  fat_loss: { label: 'Lose fat', restSec: 40, rest: 'Do it as a circuit: one round of each move in a row, rest 30-45 sec, then repeat.' },
  muscle: { label: 'Build muscle', restSec: 75, rest: 'Rest 60-90 sec between rounds. Pick a weight or pace where the last 2 times feel hard.' },
  strength: { label: 'Get stronger', restSec: 105, rest: 'Rest 90-120 sec between rounds. Move slowly: 3 seconds down, 1 second up.' },
  health: { label: 'Feel healthier', restSec: 50, rest: 'Rest 45-60 sec between rounds.' },
};
export const EXPERIENCE = {
  new: { label: 'just starting', level: 1 },
  some: { label: 'trains sometimes', level: 2 },
  regular: { label: 'trains regularly', level: 3 },
};

function dose(kind, level, weighted, minutes, goal) {
  let sets = minutes >= 30 ? 3 : 2;
  if (level >= 4) sets = Math.min(4, sets + 1);
  if (goal === 'muscle' && minutes >= 20) sets = Math.min(4, sets + 1);
  if (kind === 'hold') return `${sets} × ${20 + level * 10}s`;
  const reps = goal === 'strength' && weighted ? 5 + level : weighted ? 8 + level : 8 + level * 2;
  return `${sets} × ${reps}`;
}

export function buildWorkout({ minutes, equipment, focus, level, seed, goal = null, prefs = null }) {
  const count = minutes <= 15 ? 3 : minutes <= 25 ? 4 : minutes <= 40 ? 5 : 6;
  const primary = LIB[equipment];
  const secondary = equipment === 'gym' ? LIB.dumbbells : LIB.bodyweight;
  const used = new Set();
  const exercises = [];
  const patterns = PATTERNS[focus].slice(0, count);
  const cardio = prefs?.cardio ?? goal === 'fat_loss';
  if (cardio && count >= 4) patterns[count - 1] = 'cardio'; // finish with a cardio burst
  const poolFor = (pattern) => pattern === 'cardio' ? CARDIO : [...primary[pattern], ...(equipment === 'bodyweight' ? [] : secondary[pattern])];
  // Home dumbbells or bands go where they help most, not in every move:
  // pulling moves (bodyweight back moves are weak), one squat or hinge, and the first press on an arms day.
  // Core and cardio stay bodyweight; the rest mix. At most 3 moves with equipment.
  const homeKit = equipment === 'dumbbells' || equipment === 'bands';
  const nth = {};
  let kitUsed = 0;
  const sourceFor = (pattern) => {
    nth[pattern] = (nth[pattern] ?? 0) + 1;
    if (!homeKit || pattern === 'cardio') return 'mixed';
    if (kitUsed >= 3 || pattern === 'core') return 'body';
    if (pattern === 'back') return 'kit';
    if (nth[pattern] === 1 && (pattern === 'lower' || (pattern === 'arms' && focus === 'arms'))) return 'kit';
    return 'mixed';
  };
  patterns.forEach((pattern, i) => {
    // Moves she said to skip are out; moves she loves come first. If a whole group is out
    // (bad knees on leg day), borrow a safe move from another group.
    const order = (pool) => pool.map((_, k) => pool[(seed + i + k) % pool.length]).filter(([n]) => !used.has(n) && !avoids(prefs, n));
    const source = sourceFor(pattern);
    let picks = source === 'kit' ? order(primary[pattern]) : source === 'body' ? order(LIB.bodyweight[pattern]) : [];
    if (!picks.length) picks = order(poolFor(pattern));
    if (!picks.length) picks = ['lower', 'back', 'core', 'arms'].flatMap((p) => order(poolFor(p)));
    if (!picks.length) return;
    const [name, kind] = picks.find(([n]) => likes(prefs, n)) ?? picks[0];
    used.add(name);
    if (homeKit && primary[pattern]?.some(([n]) => n === name)) kitUsed += 1;
    const weighted = equipment !== 'bodyweight' && pattern !== 'cardio' && Object.values(primary).some((g) => g.some(([n]) => n === name));
    exercises.push({ name, dose: dose(kind, level, weighted, minutes, goal) });
  });
  // A muscle she wants stronger ("I want stronger legs"): one extra normal move for it, unless today already trains it.
  const MORE_PATTERN = { legs: 'lower', glutes: 'lower', arms: 'arms', core: 'core' };
  const DAY_HAS = { lower: ['lower', 'full'], arms: ['arms', 'upper'], core: ['core'] };
  let extra = 0;
  for (const area of prefs?.more ?? []) {
    const pattern = MORE_PATTERN[area];
    if (!pattern || extra >= 2 || (DAY_HAS[pattern].includes(focus) && focus !== 'full')) continue;
    const pool = [...primary[pattern], ...(equipment === 'bodyweight' ? [] : secondary[pattern])];
    const ok = pool.map((_, k) => pool[(seed + k) % pool.length]).filter(([n]) => !used.has(n) && !avoids(prefs, n));
    const pick = (area === 'glutes' && ok.find(([n]) => /bridge|thrust|glute/i.test(n))) || ok[0];
    if (!pick) continue;
    used.add(pick[0]); extra += 1;
    const weighted = equipment !== 'bodyweight' && primary[pattern].some(([n]) => n === pick[0]) && equipment !== 'bodyweight';
    exercises.push({ name: pick[0], dose: dose(pick[1], level, weighted, minutes, goal), extra: area });
  }
  // A weak spot she wants to build up ("weak knees", "腿没力"): one gentle move for it, light, at most 2 in all.
  let gentle = 0;
  for (const area of prefs?.strengthen ?? []) {
    if (gentle >= 2) break;
    const pool = STRENGTHEN[area] ?? [];
    const pick = pool.map((_, k) => pool[(seed + k) % pool.length]).find(([n]) => !used.has(n) && !avoids(prefs, n));
    if (!pick) continue;
    used.add(pick[0]); gentle += 1;
    exercises.push({ name: pick[0], dose: pick[1] === 'hold' ? '2 × 20s' : '2 × 10', gentle: area });
  }
  return { minutes, equipment, focus, level, goal, exercises, ...(hasMovePrefs(prefs) ? { fits: describeMovePrefs(prefs), prefs: { avoid: [...(prefs.avoid ?? [])], like: [...(prefs.like ?? [])], cardio: prefs.cardio, ...(prefs.strengthen?.length ? { strengthen: [...prefs.strengthen] } : {}), ...(prefs.more?.length ? { more: [...prefs.more] } : {}) } } : {}) };
}

// "3 × 12" -> "3 rounds × 12 times", "3 × 40s" -> "3 rounds × 40 sec" (plain words, no gym jargon)
export function humanDose(dose) {
  const m = String(dose).match(/^(\d+) × (\d+)(s?)$/);
  return m ? `${m[1]} rounds × ${m[2]} ${m[3] ? 'sec' : 'times'}` : dose;
}

const shortName = (n) => n.replace(/\s*\(each side\)$/, '');
// One form tip for the riskiest move today, from that move's most common mistake.
const RISK_ORDER = [/deadlift|romanian/i, /shoulder press|overhead press|pike/i, /squat|lunge|step-up|leg press/i, /\brows?\b|pulldown|pull-up/i, /push-up|bench press|floor press|chest press|dips/i, /crunch|twist|knee raises/i, /plank/i];
function safetyLine(exercises) {
  for (const re of RISK_ORDER) {
    const e = exercises.find((x) => re.test(x.name) && infoFor(x.name)?.mistake);
    if (e) return [`⚠️ Form check, ${shortName(e.name).replace(/\s*\(.*\)$/, '').toLowerCase()}: ${infoFor(e.name).mistake}`];
  }
  return [];
}

const FOOD_FAQ = [
  [/\b(?:what (?:should|can|do) i eat|what to eat|best (?:food|meal|snack)) (?:after|post)[- ]?(?:a |my |the )?(?:workout|training|gym|exercise)|\bpost[- ]workout (?:meal|food|snack)s?\b|练完(?:吃什么|该吃什么)/,
    "After a workout, aim for protein plus some carbs within a couple of hours 💪\n• Greek yogurt with fruit\n• Eggs on toast\n• Chicken or tofu with rice\n• A protein shake and a banana\n• Chocolate milk\nDrink water too. Text MEALS for a full day of meals."],
  [/\b(?:high[- ]protein|protein[- ]?(?:rich|packed)|healthy) snacks?\b|\bsnack ideas\b|高蛋白(?:零食|小吃)/,
    "Easy high-protein snacks 🥚\n• Greek yogurt (about 15 g protein)\n• 2 hard-boiled eggs (12 g)\n• Cottage cheese with fruit (14 g)\n• Edamame, 1 cup (17 g)\n• Tuna on crackers (20 g)\n• A handful of nuts with cheese (10 g)\nText MEALS for a full day of meals."],
  [/\b(?:cheap|budget|affordable|inexpensive)\b.*\b(?:meals?|food|eating|groceries)\b|\bon a budget\b|\btight budget\b|\$\s?\d+\b.*\b(?:groceries|grocery|food|week)\b|\b\d+ (?:dollars|bucks)\b.*\b(?:groceries|grocery|food|week)\b|\bbroke\b.*\bfood\b|便宜(?:又)?健康/,
    "Cheap, healthy staples 💸\n• Eggs, canned tuna, beans and lentils for protein\n• Rice, oats and potatoes\n• Frozen vegetables and bananas\n• Peanut butter and plain yogurt\nTry eggs and rice with frozen veggies, or lentil soup. Text MEALS for a full day, or tell me what you have, like \"I have eggs and rice\"."],
];

// "what reminders do I have?", "show my reminders": a question, never an off switch.
export const REMINDER_ASK = /^(?:(?:what|which) (?:reminders?|check-?ins?|notifications?) (?:do i have|are (?:on|set)|did i set)|(?:show|list|see|check)(?: me)? (?:my )?(?:reminders?|check-?ins?)|my (?:reminders?|check-?ins?)|(?:do i have|are there) (?:any )?(?:reminders?|check-?ins?)(?: on| set)?|when (?:are|is) my (?:reminders?|check-?ins?)|what time (?:is|are) my (?:reminders?|check-?ins?)|what time (?:do|will) you (?:remind|text|message) me|我(?:有|设了)(?:哪些|什么)提醒|提醒(?:有哪些|是几点))[?？!.]*$/;

const BURN_Q = /\b(?:how many|how much)\b.*\b(?:calories|cals?|kcal)\b.*\bburn(?:ed|t)?\b|\b(?:calories|cals?) (?:i )?burn(?:ed|t)\b|\bwhat did i burn\b|消耗了?多少|燃烧了?多少/;

// Messages that change the workout she is looking at (length, level, place, a missing machine). The rules handle them.
export const TODAY_EDIT = /^(?:actually |oh |sorry |wait |ok |can you |please )*(?:make it|change it to|i only have|only have|just|only)\s+\d{1,2}\b|^(?:can you |please |could you )?(?:give me |make it |make this |i want |send me )?(?:a |an )?(?:harder|tougher|more intense|easier|lighter|gentler)\b|\bcan i do (?:this|it|that)\b.*\b(?:at|in|on)\b|^(?:i )?(?:don'?t|do not|dont) have (?:a |an |the |any )?\S|^(?:can you |could you |please )?(?:swap|replace|switch)\b/;

const RECIPE_ASK = /\b(?:give me|send me|suggest|recommend|ideas? for|any|need|want|what'?s a good|a good|an easy|a quick|a healthy|show me)\b.*\b(?:breakfasts?|lunch(?:es)?|dinners?|snacks?|meals?|recipes?)\b|\b(?:breakfast|lunch|dinner|snack|meal)s? (?:ideas?|options?|recipes?)\b|^(?:a |an |some )?(?:high[- ]protein|low[- ]cal(?:orie)?|low[- ]carb|healthy|easy|quick|cheap|vegan|vegetarian|veggie|plant[- ]based|pescatarian|gluten[- ]free|dairy[- ]free)(?: (?:high[- ]protein|low[- ]carb|healthy|easy|quick|cheap|vegan|vegetarian|veggie|plant[- ]based|gluten[- ]free|dairy[- ]free))* (?:breakfasts?|lunch(?:es)?|dinners?|snacks?|meals?|recipes?)(?: ideas?)?[.!?]*$|^(?:a |an |some )?(?:breakfasts?|lunch(?:es)?|dinners?|snacks?|meals?)(?: ideas?)? (?:under|below|less than) \d{3}(?: ?(?:cal|cals|calories|kcal))?[.!?]*$/;

const STATS_ASK = /\b(stats|streak|progress)\b|^what did i do (?:today|this week|this month)\b|\bhow many (?:workouts|times)\b.*\b(?:did i|have i|this week|this month)\b|^how am i doing|^how('?s| is) my (week|progress)|我(练|做)得怎么样|我的进度/;
const statsText = (state, today) => `Streak: ${plural(state.streak, 'day')} 🔥 · Workouts: ${state.total}${weekLine(state, today) || ` · This week: ${plural(new Set((state.history ?? []).filter((d) => d >= weekStartKey(today) && d <= today)).size, 'day')}`} · Level ${state.level}/5\nText DASHBOARD for your charts: today, week, month and trend.`;

function formatWorkout(w, assumedEquipment, url) {
  if (w.kind === 'flow') return formatFlow(w, url);
  const warm = warmupFor(w.focus, w.prefs, w.minutes), cool = cooldownFor(w.focus, w.prefs, w.minutes);
  const lines = [
    `🏋️‍♀️ ${w.minutes}-min ${FOCUS_LABEL[w.focus]} workout (${EQUIPMENT_LABEL[w.equipment]}, level ${w.level})`,
    ...(w.homeKit ? [`Using your ${KIT_LABEL[w.equipment]} 🏠 No ${KIT_LABEL[w.equipment]} today? Reply NO WEIGHTS and I'll swap.`] : []),
    ...(w.goal ? [`🎯 Goal: ${GOALS[w.goal].label}`] : []),
    `🔥 Warm up ${mobMinutes(warm)} min: ${warm.map((x) => shortName(x.name).toLowerCase()).join(' · ')}`,
    ...w.exercises.map((e, i) => `${i + 1}. ${e.name}: ${humanDose(e.dose)}${infoFor(e.name) ? ` (${infoFor(e.name).cue})` : ''}${e.gentle ? ` 💚 gentle, for your ${areaWord(e.gentle)}` : ''}${e.extra ? ` 💪 extra, for stronger ${areaWord(e.extra)}` : ''}`),
    `${(GOALS[w.goal] ?? GOALS.health).rest} Stop if anything hurts.`,
    ...safetyLine(w.exercises),
    `🧊 Cool down ${mobMinutes(cool)} min: ${cool.map((x) => shortName(x.name).toLowerCase()).join(' · ')}`,
    ...(w.fits ? [`✅ Fits you: ${w.fits}`] : []),
  ];
  if (url) lines.push(`👉 Timer for the warm-up, each move and the cool-down: ${url}`);
  if (assumedEquipment) lines.push('(I assumed no equipment. Say "dumbbells", "bands" or "gym" to switch.)');
  lines.push('Reply DONE when you finish. Add "too easy" or "too hard" and I\'ll adjust.');
  return lines.join('\n');
}

// Yoga & stretch: each pose with how long to hold it.
function formatFlow(w, url) {
  const lines = [
    `🧘 ${w.minutes}-min Yoga & stretch (no equipment)`,
    ...w.exercises.map((e, i) => {
      const sec = Number(e.dose.match(/(\d+)s$/)?.[1]);
      const side = /\(each side\)/.test(e.name);
      return `${i + 1}. ${shortName(e.name)}: ${sec} sec${side ? ' each side' : ''}${infoFor(e.name) ? ` (${infoFor(e.name).cue})` : ''}`;
    }),
    'Breathe slowly. Ease into each stretch and never push into pain.',
  ];
  if (url) lines.push(`👉 Follow along with a timer: ${url}`);
  lines.push('Reply DONE when you finish.');
  return lines.join('\n');
}

const HELP =
  'Tell me how much time you have, where you are, and what you want to train. For example: ' +
  '"I have 30 minutes at home and want to work my legs". ' +
  'For food, text MEALS for today\'s meals, or tell me what you have, like "I have chicken, rice and spinach". ' +
  'STRETCH or "20 min yoga" for a stretch day, WARM UP or COOL DOWN anytime. ' +
  'Reply DONE to log a workout, STATS for your streak, EQUIPMENT for what you have at home, SETTINGS to change your choices, STOP to opt out.';

const FOOD_HINT = '\n\n🍳 Hungry? Text MEALS, or tell me what is in your fridge.';

const ASK_WORKOUT =
  'Tell me how much time you have, where you are, and what you want to train. For example:\n' +
  '"I have 30 minutes at home and want to work my legs"';

const GOAL_Q =
  "What's your main goal?\n1️⃣ Lose fat\n2️⃣ Build muscle\n3️⃣ Get stronger\n4️⃣ Feel healthier and more energetic";
const EXPERIENCE_Q =
  'How much training experience do you have?\n1️⃣ Just starting\n2️⃣ I train sometimes\n3️⃣ I train regularly';
const DAYS_Q = 'How many days a week do you want to train? Reply a number from 2 to 6.';
const BODY_Q =
  "Optional 🙂 Want a daily calorie and protein target? Send your height, weight and age, like:\n" +
  '165 cm, 60 kg, 25\n(or 5\'5", 130 lb, 25)\n' +
  'It stays private between us. Not comfortable? Just reply SKIP.';
const paceQ = (goal) => {
  const lose = goal === 'fat_loss';
  return (lose ? 'How fast do you want to lose fat?' : 'How fast do you want to build muscle?') + '\n' +
    (lose
      ? '1️⃣ Gentle: about 0.25 kg (½ lb) a week, easiest to keep up\n2️⃣ Steady: about 0.4 kg (1 lb) a week\n3️⃣ Faster: about 0.5 kg+ a week, harder, best for a few weeks'
      : '1️⃣ Lean: slow, almost no extra fat\n2️⃣ Steady: a good balance\n3️⃣ Faster: more food, some extra fat') +
    `\nGot a goal? Add it, like "2, ${lose ? 'lose 5 kg' : 'gain 3 kg'}" or "2, goal ${lose ? '130 lb' : '60 kg'}". Or reply SKIP.`;
};
const STYLE_Q =
  'What food do you like? Pick one or more, like "1 3":\n1️⃣ Chinese / Asian\n2️⃣ Mexican\n3️⃣ Mediterranean / Italian\n4️⃣ Indian\n5️⃣ American / simple\n6️⃣ Anything\n7️⃣ Something else? Just type it, like "Thai" or "French"';
const REMIND_Q =
  'Last one 🙂 Want a short daily check-in?\n☀️ 8 am: today\'s meals and a workout nudge\n🌙 9 pm: a summary of your day\n' +
  '1️⃣ Yes please\n2️⃣ No thanks\nYou can change the times anytime, like MORNING 7:30 or SUMMARY 10pm. Want a workout nudge too? Text WORKOUT 6pm anytime.';
const DIET_Q =
  'Also optional: any food needs?\n1️⃣ I eat everything\n2️⃣ Vegetarian\n3️⃣ Vegan\n4️⃣ Pescatarian (fish, no meat)\n' +
  'Or tell me allergies, like "no peanuts" or "allergic to eggs". Reply SKIP to skip.';

// First hello: only what a workout needs (time and place). Goals come after her first DONE.
const WELCOME =
  "Hi! I'm your Iron Women coach 💪\n" +
  'How much time do you have today, and where will you train?\n' +
  'For example: "20 min at home, no equipment", "30 min, small dumbbells" or "45 min at the gym"\n' +
  'Want an easy day? Text STRETCH for yoga & stretching 🧘';

const ZH_NUM = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7 };

function parseGoal(t) {
  if (/\b(?:gain|put on|bulk)\b.*\b(?:weight|mass|pounds|lbs|kg)\b|\bbulk(?:ing)?\b|增重|长胖/.test(t)) return 'muscle';
  if (/^\s*1\s*$|lose|fat|weight|slim|lean|减肥|减脂|瘦|掉秤/.test(t)) return 'fat_loss';
  if (/^\s*2\s*$|muscle|tone|toned|build|增肌|肌肉|塑形|线条/.test(t)) return 'muscle';
  if (/^\s*3\s*$|strong|strength|力量|变强/.test(t)) return 'strength';
  if (/^\s*4\s*$|health|energy|energetic|feel better|健康|精力|精神|状态/.test(t)) return 'health';
  return null;
}

function parseExperience(t) {
  if (/^\s*1\s*$|new|beginner|just start|starting|never|新手|刚开始|没练过|从来没|零基础|小白/.test(t)) return 'new';
  if (/^\s*2\s*$|sometimes|occasional|a bit|little|偶尔|有时|练过一点|有一点/.test(t)) return 'some';
  if (/^\s*3\s*$|regular|often|experienced|a lot|always|经常|一直|规律|老手|很多年/.test(t)) return 'regular';
  return null;
}

function weekStartKey(today) {
  const [y, m, d] = today.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7)); // back to Monday
  return date.toISOString().slice(0, 10);
}

function feedbackOf(t) {
  if (/太难|太累|简单点/.test(t)) return -1;
  if (/太简单|太轻松|难一点/.test(t)) return 1;
  if (/too easy|easy|more|harder/.test(t)) return 1;
  if (/too hard|hard|tough|tired|exhausted|easier|less/.test(t)) return -1;
  return 0;
}

// "too easy" / "too hard": show what really changes next time, using the same time and place as her last workout.
// Moves rotate each workout, so the examples are from the workout she'd get next, at the old and the new level.
function levelChangeText(state, from, to, dir) {
  if (from === to) {
    if (dir > 0) return `You're at the top level (${to}/5) already 💪 For more, ask for a longer workout or add weights.`;
    if (dir < 0) return `You're at the easiest level (${to}/5) already. Try a shorter one, like 15 min, and rest as long as you need.`;
    return null;
  }
  const head = to > from ? `Level ${to}/5 next time 💪` : `Next time is a bit lighter: level ${to}/5 👍`;
  const w = state.active?.kind === 'flow' ? state.lastWorkout : state.active ?? state.lastWorkout;
  if (!w?.minutes) return `${head} ${to > from ? 'A few more times per move and longer holds.' : 'A few fewer times per move and shorter holds.'}`;
  const args = { minutes: w.minutes, equipment: w.equipment ?? 'bodyweight', focus: w.focus ?? 'full', seed: state.total, goal: state.profile?.goal ?? w.goal ?? null, prefs: state.moves };
  const old = buildWorkout({ ...args, level: from }).exercises;
  const now = buildWorkout({ ...args, level: to }).exercises;
  const parse = (d) => { const m = String(d).match(/^(\d+) × (\d+)(s?)$/); return m && { sets: +m[1], n: +m[2], hold: Boolean(m[3]) }; };
  const shown = []; let roundsFrom = null, roundsTo = null;
  for (let i = 0; i < now.length; i++) {
    const a = parse(old[i]?.dose), b = parse(now[i].dose);
    if (!a || !b) continue;
    if (a.sets !== b.sets) { roundsFrom = a.sets; roundsTo = b.sets; }
    if (a.n === b.n || shown.some((x) => x.hold === b.hold)) continue; // one move with times, one with a hold
    shown.push({ hold: b.hold, line: `• ${now[i].name}: ${b.n} ${b.hold ? 'sec' : 'times'} (was ${a.n})` });
  }
  const rounds = roundsTo != null ? `\nAnd ${roundsTo} rounds instead of ${roundsFrom}.` : '';
  return `${head} Your next ${w.minutes} min, for example:\n${shown.map((x) => x.line).join('\n')}${rounds}`;
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function weekLine(state, today) {
  if (!state.profile?.days) return '';
  const start = weekStartKey(today);
  const done = new Set((state.history ?? []).filter((d) => d >= start && d <= today)).size;
  return ` · This week: ${done}/${state.profile.days}${done >= state.profile.days ? ' ✅' : ''}`;
}

// ---------- Daily check-ins
function handleReminderCommands(state, t, { now, tz, mealId, mealUrl }) {
  const r = reminderState(state);
  const zone = () => ZONE_NAMES[r.tz ?? tz] ?? (r.tz ?? tz);
  const status = () => (r.on
    ? r.morning == null && r.workout == null && r.evening == null ? 'All daily check-ins are off.' : `Daily check-ins are on: ☀️ ${r.morning != null ? fmtClock(r.morning) : 'off'} · 💪 ${r.workout != null ? fmtClock(r.workout) : 'off'} · 🌙 ${r.evening != null ? fmtClock(r.evening) : 'off'} (${zone()}).`
    : 'Daily check-ins are off.') +
    '\nChange them with MORNING 7:30, WORKOUT 6pm, SUMMARY 10pm, TIME ZONE New York, NO MORNING, NO WORKOUT REMINDER, NO SUMMARY or REMINDERS OFF.';

  // Workout reminder: "WORKOUT 6pm", "remind me to work out at 6", "workout reminder 7:30am".
  if (/^(?:no|no more|stop|stop the|turn off|cancel|i don'?t (?:want|need)) (?:the |my |any )?(?:workout|exercise|training|gym) (?:reminders?|nudges?|texts?|messages?)(?: please)?[.!]?$/.test(t)) {
    r.workout = null;
    return { intent: 'reminders', text: 'No more workout reminders ✅\n' + status() };
  }
  const wAsk = /^(workout|exercise|training|gym) (reminders?|nudges?)$|^remind me to (work ?out|exercise|train|move)$/.test(t);
  if (wAsk) return { intent: 'reminders', text: `What time should I remind you to work out? For example: WORKOUT 6pm or WORKOUT 7am${r.workout != null ? `\nRight now it's ${fmtClock(r.workout)}.` : ''}` };
  const wTime = t.match(/^(?:remind me to (?:work ?out|exercise|train|move)|(?:workout|exercise|training|gym) (?:reminders?|nudges?)|workout|exercise|gym)\s+(?:at\s+)?(.+)$/);
  if (wTime && !/\bmin|\bhour|\bhr/.test(wTime[1]) && (/^remind|reminder|nudge/.test(t) || /\d\s*(am|pm|a\.m\.|p\.m\.)|\d:\d\d/.test(wTime[1]))) {
    let min = parseClock(wTime[1]);
    if (min == null) return { intent: 'reminders_retry', text: 'What time? For example: WORKOUT 6pm' };
    if (!/am|pm|a\.m\.|p\.m\./.test(wTime[1]) && min >= 60 && min < 6 * 60) min += 12 * 60; // "at 5" means 5 pm
    const wasOn = r.on;
    r.workout = min;
    if (!wasOn) { r.on = true; r.morning = null; r.evening = null; }
    return { intent: 'reminders', text: `Got it 💪 I'll remind you to work out every day at ${fmtClock(min)} (${zone()}). If you already trained that day, I'll stay quiet.` +
      (wasOn ? '' : '\nWant a morning plan and a 9 pm summary too? Text REMINDERS ON.') + '\nText NO WORKOUT REMINDER to stop.' };
  }

  if (/^(reminders?|check-?ins?|notifications?)$/.test(t) || REMINDER_ASK.test(t)) return { intent: 'reminders', text: status() };
  if (/^((reminders?|check-?ins?) on|yes reminders|turn on reminders)$/.test(t)) {
    r.on = true; r.morning ??= 8 * 60; r.evening ??= 21 * 60;
    return { intent: 'reminders', text: '✅ ' + status() };
  }
  if (/^((reminders?|check-?ins?) off|no (more )?reminders|turn off (the |my )?reminders|stop (reminding me|the reminders|reminders|messaging me|texting me)( please)?|(please )?(don'?t|do not) remind me( anymore)?)[.!]?$/.test(t)) {
    r.on = false;
    return { intent: 'reminders', text: "Okay, no more check-ins. Text REMINDERS ON anytime to get them back." };
  }
  if (/^(?:turn (?:off )?everything(?: off)?|turn it all off|stop everything|no more messages)[.!]?$/.test(t)) {
    r.on = false;
    return { intent: 'reminders', text: "Okay, no more check-ins ✅ I'll only reply when you text me. To stop all messages from me, text STOP. Text REMINDERS ON anytime to get check-ins back." };
  }
  if (/^(?:no|no more|stop|stop the|turn off|cancel|i don'?t (?:want|need)) (?:the |my |any )?mornings?(?: messages?| plans?| texts?| check-?ins?)?(?: please)?[.!]?$/.test(t) || /^(?:please )?(?:stop|don'?t|do not) (?:texting|messaging|sending|text|message) me (?:in the|every|each) mornings?(?: anymore| please)?[.!]?$/.test(t)) {
    r.morning = null;
    return { intent: 'reminders', text: 'No more morning messages ✅\n' + status() };
  }
  if (/^(?:no|no more|stop|stop the|turn off|cancel|i don'?t (?:want|need)) (?:the |my |any )?(?:summary|summaries|evenings?|night(?:ly)?|9 ?pm)(?: messages?| summar(?:y|ies)| texts?| check-?ins?)?(?: please)?[.!]?$/.test(t) || /^(?:please )?(?:stop|don'?t|do not) (?:texting|messaging|sending|text|message) me (?:in the evenings?|at night|every (?:evening|night)|each (?:evening|night))(?: anymore| please)?[.!]?$/.test(t)) {
    r.evening = null;
    return { intent: 'reminders', text: 'No more evening summaries ✅\n' + status() };
  }
  // "only workout reminders": the workout nudge stays, morning and evening go.
  if (/^(?:just|only) (?:the |my )?(?:workout|exercise|gym) (?:reminders?|nudges?)(?: please)?[.!]?$/.test(t)) {
    r.morning = null; r.evening = null;
    if (r.workout == null) return { intent: 'reminders', text: 'Got it: only workout reminders ✅ What time should I remind you? For example: WORKOUT 6pm' };
    r.on = true;
    return { intent: 'reminders', text: 'Got it: only workout reminders ✅\n' + status() };
  }
  // "send me meals in the morning": the morning message (it has the day's meals).
  if (/^(?:(?:also|and|can you|could you|please) )*(?:send|text|give) me (?:my |the |today'?s )?(?:meals?|meal plan|menu|food)(?: plan)? (?:in the|every|each) mornings?(?: please)?[.!]?$/.test(t)) {
    r.on = true; r.morning ??= 8 * 60;
    return { intent: 'reminders', text: `Got it ☀️ Every morning at ${fmtClock(r.morning)} (${zone()}) I'll text you the day's meals. Change the time with MORNING 7:30.` };
  }
  const mTime = t.match(/^(?:morning|wake ?up|morning message)s?\s+(?:at\s+)?(.+)$/);
  if (mTime) {
    const min = parseClock(mTime[1]);
    if (min == null) return { intent: 'reminders_retry', text: 'What time? For example: MORNING 7:30' };
    r.morning = min; r.on = true;
    return { intent: 'reminders', text: `Got it ☀️ Morning message at ${fmtClock(min)} (${zone()}).` };
  }
  const eTime = t.match(/^(?:summary|evening|night|evening summary|day summary)\s+(?:at\s+)?(.+)$/);
  if (eTime && /\d/.test(eTime[1])) {
    const min = parseClock(eTime[1], { evening: true });
    if (min == null) return { intent: 'reminders_retry', text: 'What time? For example: SUMMARY 9:30pm' };
    r.evening = min; r.on = true;
    return { intent: 'reminders', text: `Got it 🌙 Day summary at ${fmtClock(min)} (${zone()}).` };
  }
  const z = t.match(/^(?:time ?zone|tz|i'?m in|i live in|i am in)\s+(.+)$/);
  if (z) {
    const found = parseZone(z[1]);
    if (!found) return { intent: 'reminders_retry', text: 'I don\'t know that one. Try a city, like TIME ZONE New York, Chicago, Denver or Los Angeles.' };
    r.tz = found;
    return { intent: 'reminders', text: `Time zone set: ${ZONE_NAMES[found] ?? found} ✅\n` + status() };
  }
  if (/^(summary|my day|day summary|daily summary|today'?s summary|how did i do( today)?\??|recap)$/.test(t)) {
    return { intent: 'summary', text: summaryMessage(state, { now, tz }) };
  }
  if (/^(morning|good morning|today'?s plan|plan for today|my plan)$/.test(t)) {
    return { intent: 'morning', text: morningMessage(state, { now, tz, mealId, mealUrl }) };
  }
  return null;
}

function weekDone(state, today) {
  const start = weekStartKey(today);
  return new Set((state.history ?? []).filter((d) => d >= start && d <= today)).size;
}

const fmtN = (x) => Math.round(x).toLocaleString('en-US');

function handleCycle(state, t, today) {
  if (/^(cycle|my cycle|phase|my phase|cycle info|period|my period|cycle tracking|track my (cycle|period))$/.test(t)) {
    const p = cyclePhase(state.cycle, today);
    return { intent: 'cycle_info', text: p ? cycleReport(p) : CYCLE_HOW };
  }
  if (/^(cycle off|stop cycle|no cycle|turn off cycle|cycle tracking off|stop tracking my (cycle|period)|delete (my )?cycle)$/.test(t)) {
    state.cycle = { on: false };
    return { intent: 'cycle_off', text: 'Done. Cycle tracking is off and your dates are deleted. Text CYCLE anytime to turn it back on.' };
  }
  const end = parsePeriodEnd(t, today);
  if (end === 'too_old') return { intent: 'cycle_retry', text: 'That\'s more than 2 months ago. Text when your most recent period ended, like "period ended Dec 8".' };
  if (end) {
    if (!state.cycle?.start) return { intent: 'cycle_retry', text: 'Got it. When did that period start? Text it like "period started Dec 3", and I\'ll remember both.' };
    const days = daysBetween(state.cycle.start, end) + 1;
    if (days < 2 || days > 10) return { intent: 'cycle_retry', text: `That would make your period ${days < 2 ? 'less than 2 days' : `${days} days`} long, from ${state.cycle.start}. If the start date is wrong, text "period started Dec 3" first.` };
    state.cycle = { ...state.cycle, on: true, periodLen: days };
    const p = cyclePhase(state.cycle, today);
    return { intent: 'cycle_set', text: `Got it 🌙 Your period lasted ${days} days. I'll use that for your next cycles too.` + (p ? `\n${cycleReport(p)}` : '') };
  }
  const start = parsePeriodStart(t, today);
  const len = /\bcycle\b/.test(t) ? parseCycleLength(t) : null;
  if (start === 'too_old') return { intent: 'cycle_retry', text: 'That\'s more than 2 months ago. Text the first day of your most recent period, like "period started Dec 3".' };
  if (len === 'bad') return { intent: 'cycle_retry', text: 'Cycles are usually 21 to 40 days. Text a number in that range, like "my cycle is 30 days".' };
  if (!start && !len) return null;
  const first = !state.cycle?.start;
  state.cycle = { ...(state.cycle ?? {}), on: true, len: len || state.cycle?.len || DEFAULT_LEN, ...(start ? { start } : {}) };
  if (!state.cycle.start) return { intent: 'cycle_len', text: `Got it: a ${state.cycle.len}-day cycle. Now text the first day of your last period, like "period started Dec 3".` };
  const p = cyclePhase(state.cycle, today);
  return { intent: start ? 'cycle_set' : 'cycle_len', text: (start ? 'Got it 🌙 ' : `Got it: a ${state.cycle.len}-day cycle. `) + (p ? cycleReport(p) : '') + (first ? `\n\n${CYCLE_NOTE}` : '') };
}

function logMove(state, move, { now, tz, date }) {
  // UNDO puts everything back as it was before this log.
  const snap = { streak: state.streak, lastDate: state.lastDate ?? null, history: [...(state.history ?? [])], total: state.total };
  const today = dateKey(now, tz);
  const yesterday = dateKey(new Date(now.getTime() - 86400000), tz);
  // "I did yoga yesterday": it goes on yesterday's day, and today's streak is left alone.
  if (move.when === 'yesterday') {
    const kcalY = move.kcal ?? estimateKcal(move, state.profile?.body?.weightKg);
    recordWorkout(state, yesterday, { type: move.type, minutes: move.minutes, kcal: kcalY, kcalSource: move.kcal ? 'you' : 'estimate', source: 'self' });
    state.lastEntry = { kind: 'move', date: yesterday, name: `${move.type} ${move.minutes} min`, snap };
    state.total += 1;
    if (!state.lastDate || state.lastDate < yesterday) { state.streak = 1; state.lastDate = yesterday; state.history = [...(state.history ?? []), yesterday].slice(-60); }
    return `✅ Logged for yesterday: ${move.type} · ${move.minutes} min${state.profile?.hideNumbers ? '' : ` · ~${fmtN(kcalY)} cal burned`}\nWorkouts: ${state.total}. Text DASHBOARD to see your week.`;
  }
  const kcal = move.kcal ?? estimateKcal(move, state.profile?.body?.weightKg);
  recordWorkout(state, date, { type: move.type, minutes: move.minutes, kcal, kcalSource: move.kcal ? 'you' : 'estimate', source: 'self', ...(move.steps ? { steps: move.steps } : {}), ...(move.reps ? { reps: move.reps } : {}) });
  state.lastEntry = { kind: 'move', date, name: `${move.type}${move.minutes ? ` ${move.minutes} min` : ''}`, snap };
  const first = state.lastDate !== today;
  if (first) {
    state.streak = state.lastDate === yesterday ? state.streak + 1 : 1;
    state.lastDate = today;
    state.history = [...(state.history ?? []), today].slice(-60);
  }
  state.total += 1;
  const hide = state.profile?.hideNumbers;
  const what = move.reps ? `${move.reps} (~${move.minutes} min)` : move.steps ? `${move.steps.toLocaleString('en-US')} steps (~${move.minutes} min)` : `${move.minutes} min`;
  const burn = hide ? '' : ` · ${move.kcal ? '' : '~'}${fmtN(kcal)} cal burned`;
  return `✅ Logged: ${move.type} · ${what}${burn}\n🔥 Streak: ${plural(state.streak, 'day')} · Workouts: ${state.total}${weekLine(state, today)}` +
    (first ? '' : '\nNice, more movement today 💪') + '\nText DASHBOARD to see your week.';
}

// 🌙 Evening: did you train, what did you eat, how does it compare with your target.
export function summaryMessage(state, { now = new Date(), tz = 'America/Los_Angeles' } = {}) {
  const userTz = state.reminders?.tz ?? tz;
  const { date, weekday } = localTime(now, userTz);
  const hide = state.profile?.hideNumbers;
  const target = state.profile?.targets && !state.profile.targets.minor ? state.profile.targets : null;
  const lines = [`🌙 Your day (${weekday})`];

  const trained = state.lastDate === date;
  const moves = movedToday(state, date);
  const week = state.profile?.days ? ` · This week ${weekDone(state, date)}/${state.profile.days}` : '';
  lines.push(trained
    ? `🏋️ Workout: done ✅ · Streak ${plural(state.streak, 'day')} 🔥${week}`
    : `🏋️ Workout: not today. Rest days count too.${week ? ` (${week.slice(3)})` : ''}`);
  if (moves.length) {
    const mins = moves.reduce((a, m) => a + (m.minutes ?? 0), 0);
    const burned = moves.reduce((a, m) => a + (m.kcal ?? 0), 0);
    lines.push(`🏃 Moved: ${moves.map((m) => `${m.type} ${m.minutes} min`).join(', ')}${moves.length > 1 ? ` (${mins} min total)` : ''}${hide || !burned ? '' : ` · ~${fmtN(burned)} cal burned`}`);
  }

  todaysLog(state, date);
  const tot = logTotals(state);
  if (!tot.count) {
    lines.push('🍽️ Food: nothing logged. Tell me what you ate anytime, like "I had a burrito for lunch".');
  } else if (hide) {
    lines.push(`🍽️ Food: ${plural(tot.count, 'thing')} logged ✅`);
  } else {
    lines.push(target
      ? `🍽️ Food: about ${fmtN(tot.kcal)} of ${fmtN(target.kcal)} cal · ${tot.protein}${target.protein ? ` of ${target.protein}` : ''} g protein`
      : `🍽️ Food: about ${fmtN(tot.kcal)} cal · ${tot.protein} g protein`);
    if (target?.protein && tot.protein < target.protein * 0.8) lines.push('Protein was a little low. Eggs, Greek yogurt or chicken tomorrow will help.');
    if (target && state.profile?.goal === 'fat_loss' && tot.kcal < target.kcal * 0.6 && tot.count >= 2) {
      lines.push("That's quite low. Eating too little drains your energy and muscle, so don't skip meals tomorrow.");
    }
  }
  const phaseNow = cyclePhase(state.cycle, date);
  if (phaseNow && (phaseNow.key === 'luteal' || phaseNow.key === 'premenstrual') && !hide) lines.push(`${phaseLine(phaseNow)}. A little more hunger is normal now.`);
  else if (phaseNow) lines.push(phaseLine(phaseNow));
  lines.push(trained ? 'Great work today. Sleep well 😴' : 'Tomorrow is a fresh start 💪 Sleep well 😴');
  if (state.reminders?.on && state.reminders.morning != null) lines.push(`I'll send your plan at ${fmtClock(state.reminders.morning)}.`);
  return lines.join('\n');
}

// ☀️ Morning: today's meals (with the page link) and a nudge toward this week's workouts.
// The daily workout nudge at her chosen time. app.js skips it when she already moved today.
export function workoutReminderMessage(state, { now = new Date(), tz = 'America/Los_Angeles' } = {}) {
  const { date } = localTime(now, state.reminders?.tz ?? tz);
  const phase = cyclePhase(state.cycle, date);
  const streak = state.streak ? ` 🔥 ${plural(state.streak, 'day')} streak, keep it going.` : '';
  if (walkOnly(state)) return ['🚶‍♀️ Time for a walk?', 'If your doctor says it\'s OK, a gentle walk is great today. Text "walked 20 min" after to log it.', 'Not today? No problem. Text NO WORKOUT REMINDER to stop these.'].join('\n');
  return [
    `💪 Workout time!${streak}`,
    'How much time do you have? Reply like "30 min at home" or "20 min, dumbbells, upper body".',
    ...(phase?.level ? [`${phaseLine(phase)}: an easy 20 min walk or stretch counts today (text STRETCH for one).`] : []),
    'Not today? Reply SKIP. Text NO WORKOUT REMINDER to stop these.',
  ].join('\n');
}

export function morningMessage(state, { now = new Date(), tz = 'America/Los_Angeles', mealId = null, mealUrl = null } = {}) {
  const userTz = state.reminders?.tz ?? tz;
  const { date } = localTime(now, userTz);
  const food = handleFood(state, 'meals', now, { mealId, mealUrl, tz: userTz });
  const link = food?.text.match(/https?:\/\/\S+/)?.[0];
  const f = state.food ?? {};
  const seed = menuSeed(state, now, date);
  const plan = pickedPlan(state, f.plan ?? {}, mealAlternatives({ goal: state.profile?.goal ?? null, seed, avoid: f.avoid, styles: f.styles }), date).plan;
  const names = MEALS.map((m) => recipeById(plan[m])?.name).filter(Boolean);
  const lines = ['Good morning ☀️ Here\'s your day:', `🍽️ ${names.join(' · ')}`];
  if (link) lines.push(`👉 Recipes and grocery list: ${link}`);
  const phase = cyclePhase(state.cycle, date);
  if (phase) lines.push(`${phaseLine(phase)}. ${phase.train}`);
  const days = state.profile?.days;
  if (walkOnly(state)) lines.push('🚶‍♀️ A gentle walk is great today, if your doctor says it\'s OK.');
  else if (days) {
    const left = days - weekDone(state, date);
    lines.push(left > 0
      ? `💪 ${plural(left, 'workout')} left this week. Got time today? Reply like "30 min at home".`
      : `✅ You hit ${days}/${days} workouts this week. A walk or rest is perfect today.`);
  } else {
    lines.push('💪 Got time to move today? Reply like "30 min at home", or STRETCH for an easy day.');
  }
  return lines.join('\n');
}

// Everything they chose, and the text that changes each one.
function settingsMessage(state, tz) {
  state.menu = 'settings';
  const p = state.profile ?? {};
  const f = state.food ?? {};
  const r = state.reminders;
  const t = p.targets && !p.targets.minor ? p.targets : null;
  const zone = ZONE_NAMES[r?.tz ?? tz] ?? (r?.tz ?? tz);
  const kcal = p.hideNumbers ? 'hidden' : t
    ? `about ${t.kcal.toLocaleString('en-US')} a day${t.custom ? ' (your own number)' : t.pace ? `, ${t.pace} pace` : ''}`
    : 'no target yet';
  return [
    '⚙️ Your settings. Reply a number to change one:',
    `1️⃣ Goal: ${p.goal ? GOALS[p.goal].label : 'not set'}${p.days ? ` · ${plural(p.days, 'day')} a week` : ''}`,
    `2️⃣ Calories: ${kcal}`,
    `3️⃣ Food needs: ${describeAvoid(f.avoid) || 'none'}`,
    `4️⃣ Food style: ${f.styleWish ?? (f.styles === undefined ? 'not set' : describeStyles(f.styles))}`,
    `5️⃣ Daily check-ins: ${r?.on ? `☀️ ${r.morning != null ? fmtClock(r.morning) : 'off'} · 💪 ${r.workout != null ? fmtClock(r.workout) : 'off'} · 🌙 ${r.evening != null ? fmtClock(r.evening) : 'off'} (${zone})` : 'off'}`,
    `6️⃣ Show calories: ${p.hideNumbers ? 'off' : 'on'}`,
    `7️⃣ Equipment at home: ${state.homeKit ? KIT_LABEL[state.homeKit] : 'none'}`,
    `🌐 Language: ${state.lang === 'zh' ? 'Chinese (text English to switch)' : 'English (text 中文 for Chinese)'}`,
    `🏃 Moves: ${describeMovePrefs(state.moves) || 'no preferences yet'} (say "no lunges", "bad knees", "I love squats" or CLEAR MOVES)`,
    'DELETE MY DATA erases your height, weight, age and recent messages. STOP turns everything off.',
  ].join('\n');
}

function onboardSummary(state) {
  const p = state.profile ?? {};
  const avoid = describeAvoid(state.food?.avoid);
  const parts = [
    p.goal && GOALS[p.goal].label, p.experience && EXPERIENCE[p.experience].label,
    p.days && `${plural(p.days, 'day')} a week`, avoid, state.food?.styles?.length && describeStyles(state.food.styles),
  ].filter(Boolean);
  return `All set! 🎯 ${parts.join(' · ')}\nYour workouts and meal ideas will match this.\n\n` + ASK_WORKOUT + FOOD_HINT +
    '\n💡 Tell me anytime what you love or want to avoid, like "no jumping", "bad knees" or "I love running". I\'ll remember.' +
    '\n🌙 Optional: text CYCLE and I\'ll fit workouts and food to your period cycle.';
}

function saveBody(state, b) {
  state.profile = { ...(state.profile ?? {}), body: { heightCm: b.heightCm, weightKg: b.weightKg, age: b.age } };
  retarget(state);
}

function retarget(state) {
  const p = state.profile;
  if (!p?.body) return;
  p.targets = computeTargets({ ...p.body, days: p.days, goal: p.goal ?? 'health', pace: p.pace, goalKg: p.goalKg, customKcal: p.customKcal });
}

// Ask "how fast?" only when it changes something: losing fat (with room to lose) or building muscle.
function wantsPace(state) {
  const p = state.profile;
  if (!p?.targets || p.targets.minor || p.hideNumbers) return false;
  return p.goal === 'muscle' || (p.goal === 'fat_loss' && p.targets.bmi >= 20);
}

// Reads the "how fast" answer. Returns { text } on success or { retry } when it couldn't tell.
function applyPace(state, t) {
  const p = state.profile;
  const a = parsePace(t);
  if (!a) return { retry: true };
  if (a.pace) p.pace = a.pace;
  if (a.amountKg) {
    const w = p.body.weightKg;
    const goalKg = a.relative ? (p.goal === 'fat_loss' ? w - a.amountKg : w + a.amountKg) : a.amountKg;
    const goalBmi = goalKg / (p.body.heightCm / 100) ** 2;
    if (p.goal === 'fat_loss' && goalBmi < 18.5) {
      p.pace ??= 'steady';
      delete p.goalKg; retarget(state);
      return { text: `${Math.round(goalKg * 10) / 10} kg would put you under a healthy weight for your height, so I won't aim for it. Let's focus on getting stronger and leaner instead 💪\n\n` + formatTargets(p.targets, p) };
    }
    if ((p.goal === 'fat_loss' && goalKg >= w) || (p.goal === 'muscle' && goalKg <= w)) delete p.goalKg;
    else p.goalKg = Math.round(goalKg * 10) / 10;
  }
  p.pace ??= 'steady';
  retarget(state);
  return { text: formatTargets(p.targets, p) };
}

function handleBodyCommands(state, t) {
  const p = state.profile;
  if (/^(hide calories|hide numbers|numbers off|no numbers|no calories)\b/.test(t)) {
    (state.profile ??= { skipped: true }).hideNumbers = true;
    return { intent: 'numbers_off', text: "Done. I won't show calories, protein numbers or BMI. Text SHOW CALORIES to bring them back." };
  }
  if (/^(show calories|show numbers|numbers on)\b/.test(t)) {
    if (p) p.hideNumbers = false;
    return { intent: 'numbers_on', text: p?.targets ? 'Calories are back on.\n\n' + formatTargets(p.targets, p) : 'Calories are on. Text CALORIES to set a daily target.' };
  }
  if (/^(delete|forget|remove|erase) (my )?(data|numbers|weight|body|calories|info)/.test(t)) {
    if (p) { delete p.body; delete p.targets; }
    delete state.recent; delete state.careUntil;
    return { intent: 'body_deleted', text: 'Deleted 🗑️ Your height, weight, age, calorie target and our recent messages are gone. Your workouts and streak are kept. Text CALORIES anytime to set a new target.' };
  }
  if (/^(calories|my calories|calorie target|food goal|my target|targets?|macros|how many calories (?:should|do|can) i (?:eat|need|have).*)$/.test(t)) {
    if (p?.targets && !p.hideNumbers) return { intent: 'body_target', text: formatTargets(p.targets, p) + '\n\nText CALORIES UPDATE to change them.' };
    if (p?.hideNumbers) return { intent: 'body_target', text: 'Calories are hidden. Text SHOW CALORIES to see your target.' };
    state.onboarding = 'body'; state.bodyOnly = true;
    return { intent: 'onboard_body', text: BODY_Q.replace(/^Optional 🙂 /, '') };
  }
  const custom = parseCustomKcal(t);
  if (custom != null) {
    if (p?.hideNumbers) return { intent: 'body_target', text: 'Calories are hidden. Text SHOW CALORIES first.' };
    if (p?.targets?.minor) return { intent: 'body_target', text: "Since you're under 18, I won't set a calorie target. Growing bodies need plenty of food." };
    if (custom < KCAL_MIN) {
      return { intent: 'custom_kcal_low', text: `I can't set it below ${KCAL_MIN.toLocaleString('en-US')} a day. Eating less than that makes it hard to get enough protein and nutrients, and it slows your body down. Try ${KCAL_MIN.toLocaleString('en-US')} or more.` };
    }
    if (custom > KCAL_MAX) return { intent: 'custom_kcal_low', text: `That's more than I'd suggest. Pick a number up to ${KCAL_MAX.toLocaleString('en-US')}.` };
    (state.profile ??= {}).customKcal = custom;
    if (state.profile.body) { retarget(state); return { intent: 'body_target', text: formatTargets(state.profile.targets, state.profile) }; }
    state.profile.targets = { kcal: custom, protein: null, custom: true, note: "That's your own goal ✅" };
    return { intent: 'body_target', text: `Got it: about ${custom.toLocaleString('en-US')} calories a day ✅ Your meals and day summary will use it.\nWant a protein target too? Text CALORIES UPDATE with your height, weight and age.` };
  }
  if (/^(calories auto|auto calories|reset calories|use your (number|suggestion))$/.test(t)) {
    if (!p?.customKcal) return { intent: 'body_target', text: "You're already using my suggestion." };
    delete p.customKcal;
    if (p.body) { retarget(state); return { intent: 'body_target', text: 'Back to my suggestion ✅\n\n' + formatTargets(p.targets, p) }; }
    delete p.targets;
    return { intent: 'body_target', text: 'Your own goal is cleared. Text CALORIES to get my suggestion.' };
  }
  if (/^(pace|speed|change (my )?(pace|speed)|how fast|go (slower|faster)|slower|faster|gentle|steady)$/.test(t) && p?.body) {
    if (!wantsPace(state)) return { intent: 'body_target', text: p?.goal === 'fat_loss' ? "Your weight is already on the lighter side, so I keep your target at maintain. Focus on getting stronger 💪" : 'Pace is for losing fat or building muscle. Text GOALS to change your goal.' };
    if (/^(slower|gentle|steady|faster|go (slower|faster))$/.test(t)) {
      p.pace = /faster/.test(t) ? 'faster' : /slower|gentle/.test(t) ? 'gentle' : 'steady';
      retarget(state);
      return { intent: 'body_target', text: formatTargets(p.targets, p) };
    }
    state.onboarding = 'pace'; state.bodyOnly = true;
    return { intent: 'onboard_pace', text: paceQ(p.goal) };
  }
  if (/^(calories update|update (my )?(calories|weight|numbers)|new weight)/.test(t)) {
    state.onboarding = 'body'; state.bodyOnly = true;
    return { intent: 'onboard_body', text: BODY_Q.replace(/^Optional 🙂 Want a daily calorie and protein target\? /, '') };
  }
  return null;
}

// ---------- Food: cook from what you have, a day of meals, a grocery list.
// Returns { intent, text } or null when the message is not about food.
const READY_FOOD = /\b(stew|soups?|curry|chil+i(?! (flakes|powder|sauce|oil))|leftovers?|casserole|lasagna|takeout|take-out|meal prep|already (made|cooked)|cooked [a-z]+|roast(ed)? [a-z]+|dumplings|pizza)\b/;
const NOT_HAVE = /\b(don'?t|do not|dont|doesn'?t|didn'?t) (have|got)\b|\b(ran|run|i'?m) out of\b|\bno more\b|\bhaven'?t got\b|\bnot have\b|\bthere'?s no\b/;

// Remember what they have (and don't), across messages.
function rememberPantry(f, t, foods) {
  const { haveText, lackingText } = splitHaveLacking(t);
  const lack = parsePantry(lackingText.toLowerCase()).map(labelOf);
  const notHave = NOT_HAVE.test(t) ? foods.map(labelOf) : [];
  const have = parsePantry(haveText.toLowerCase()).map(labelOf).filter((x) => !notHave.includes(x));
  f.lackNames = [...new Set([...(f.lackNames ?? []).filter((x) => !have.includes(x)), ...lack, ...notHave])].slice(-20);
  f.pantry = [...new Set([...(f.pantry ?? []), ...have])].filter((x) => !f.lackNames.includes(x)).slice(-40);
}

// Three ideas from the built-in recipes. When Nebius is on, the app replaces them with the model's ideas.
function fridgeReply(state, f, t, { goal, hide, intro = null }) {
  const result = builtInIdeas({ text: t, pantry: f.pantry, avoid: f.avoid, goal, lacking: f.lackNames });
  f.ideas = result.ideas; f.last = 'fridge'; f.fridgeText = t; f.pendingAdd = null;
  return { intent: 'fridge', text: formatIdeas({ source: 'simulated', ...result }, { hide, intro }) };
}

// A plate built from food they already have ready.
function readyMeal(t, goal, hide) {
  const items = parseEatOut(t);
  const names = items.map((i) => i.name.replace(/ \(.*\)$/, '')).join(' + ') || 'what you have';
  const carbTip = goal === 'fat_loss' ? 'keep the rice or bread to about a fist' : goal === 'muscle' || goal === 'strength' ? 'a generous scoop of rice or bread is great after training' : 'about a fist of rice or bread';
  const lines = [
    `🍲 You already have a meal ready! ${names[0].toUpperCase() + names.slice(1)} makes a good plate:`,
    '• Half the plate: salad or veggies',
    '• A quarter: the protein (meat, fish, beans or tofu, about the size of your palm)',
    `• A quarter: carbs (${carbTip})`,
  ];
  if (!hide && items.length) {
    const k = items.reduce((s, i) => s + i.kcal, 0), p = items.reduce((s, i) => s + i.protein, 0);
    lines.push(`About ${k.toLocaleString('en-US')} calories · ${p} g protein (rough estimate).`);
  }
  lines.push('', `After you eat, text "I had ${names.replace(/ \+ /g, ', ')}" and I'll log it.`);
  return lines.join('\n');
}

const WORKOUT_WORDS = /workout|\btrain|exercise|\blift|\bgym\b|\bmins?\b|minutes/;
// Her meal picks on the meal page, saved under her number: { "2026-12-15-dinner": 2 } means choice 2.
// Day i of a menu made now is the local date i days on, the same dates the meal page shows.
export function pickedPlan(state, plan, alts, date) {
  const picks = state.food?.picks ?? {};
  const out = { ...plan }, other = { ...(alts ?? {}) };
  for (const m of MEALS) {
    if (picks[`${date}-${m}`] === 2 && alts?.[m] && plan[m]) { out[m] = alts[m]; other[m] = plan[m]; }
  }
  return { plan: out, alts: other };
}
// Day i of her menu. OTHER re-rolls only today (f.reroll = { date, n }), so days she already shopped for stay put.
export function menuSeed(state, now, localDay, i = 0) {
  return Math.floor(now.getTime() / 86400000) + (state.food?.shift ?? 0) + i;
}
const dateAfter = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);

function handleFood(state, t, now, { mealId = null, mealUrl = null, listUrl = null, askStyle = false, tz = 'America/Los_Angeles' } = {}) {
  const f = (state.food ??= { avoid: {}, shift: 0 });
  const localDay = localTime(now, state.reminders?.tz ?? tz).date;
  const goal = state.profile?.goal ?? null;
  const today = now.toISOString().slice(0, 10);
  const hide = !!state.profile?.hideNumbers;
  const foods = parsePantry(t);

  // Fridge to dinner: pick 1/2/3, then YES adds the missing items to the grocery list.
  if (f.last === 'fridge' && f.ideas?.length && /^\s*[1-3]\s*[.!]?\s*$/.test(t)) {
    const idea = f.ideas[Number(t.trim()[0]) - 1];
    if (idea) {
      f.picked = idea; f.pendingAdd = idea.missing.length ? idea.missing : null;
      return { intent: 'fridge_pick', text: formatPick(idea, { hide }) };
    }
  }
  if (f.pendingAdd?.length && /^(yes|y|yeah|yep|yup|sure|ok|okay|please|add( them| it)?( please)?|yes please)[.!]*$/.test(t)) {
    const added = f.pendingAdd;
    f.pendingAdd = null;
    f.listId ??= mealId;
    f.list = [...new Set([...(f.list ?? []), ...added])];
    f.listAdd = added; // the app writes these to the shared list page
    const link = f.listId && listUrl ? listUrl(f.listId) : null;
    return { intent: 'fridge_added', text: `🛒 Added ${added.join(', ')} to your grocery list (${plural(f.list.length, 'item')}).` + (link ? `\nSee it, share it and check things off:\n${link}` : '') };
  }
  if (f.pendingAdd?.length && /^(no|nope|nah|no thanks|not now)[.!]*$/.test(t)) {
    f.pendingAdd = null;
    return { intent: 'fridge_skip', text: 'Okay, not added 👍 Enjoy your meal!' };
  }
  if (/^(my pantry|pantry|what do i have|my fridge|what'?s in my fridge)\??$/.test(t)) {
    const have = f.pantry?.length ? f.pantry.join(', ') : 'nothing yet';
    return { intent: 'pantry_list', text: `🧊 I remember you have: ${have}.${f.lackNames?.length ? `\nYou're out of: ${f.lackNames.join(', ')}.` : ''}\nTell me what you have to update it, or text CLEAR PANTRY.` };
  }
  if (/^(clear|reset|empty) (my )?(pantry|fridge)$/.test(t)) {
    f.pantry = []; f.lackNames = [];
    return { intent: 'pantry_list', text: 'Pantry cleared 🧊 Tell me what you have anytime.' };
  }
  const plan = () => {
    if (f.planDate !== today || !f.plan) {
      const o = { goal, seed: menuSeed(state, now, localDay), avoid: f.avoid, styles: f.styles };
      f.plan = f.reroll?.date === localDay ? { ...mealPlan(o), ...mealReroll(o, f.reroll.n) } : mealPlan(o);
      f.planDate = today;
    }
    return f.plan;
  };
  // "明天吃什么": tomorrow's menu, the same one as the Tomorrow tab on the meal page.
  const showMeals = () => {
    const pick = (seed) => ({ goal, seed, avoid: f.avoid, styles: f.styles });
    if (/\btomorrow\b/.test(t)) {
      const seed = menuSeed(state, now, localDay, 1);
      const p = pickedPlan(state, mealPlan(pick(seed)), mealAlternatives(pick(seed)), dateAfter(localDay, 1));
      return { intent: 'meals_tomorrow', text: formatMealPlan(p.plan, goal, targetsOf(state), { hide, link: page(3, 'meals'), day: 'Tomorrow', alts: p.alts }) };
    }
    const p = pickedPlan(state, plan(), mealAlternatives(pick(menuSeed(state, now, localDay))), localDay);
    return { intent: 'meals', text: formatMealPlan(p.plan, goal, targetsOf(state), { hide, link: page(/\bweek\b/.test(t) ? 7 : 3, 'meals'), alts: p.alts }) };
  };
  // Meal page: the app saves this snapshot and the message carries its link.
  const page = (days, tab) => {
    if (!mealId || !mealUrl) return null;
    const seed = menuSeed(state, now, localDay, 1) - 1; // plansForDays adds i for day i; day 0 is plan()
    f.pageSnapshot = {
      id: mealId, days, tab, goal, hide, targets: targetsOf(state),
      plans: plansForDays({ today: plan(), goal, seed, avoid: f.avoid, styles: f.styles, days: 7 }),
      alts: Array.from({ length: 7 }, (_, i) => mealAlternatives({ goal, seed: menuSeed(state, now, localDay, i), avoid: f.avoid, styles: f.styles })), // a second choice every day
    };
    return mealUrl(mealId) + (tab === 'grocery' ? `?tab=grocery&days=${days}` : '');
  };
  // "swap lunch", "different dinner", "换个午饭": today's other choice for that meal, the same switch as on the meal page.
  const swapMeal = t.match(/^(?:swap|change|switch|replace|different|another|other|new)(?: (?:my|the|today'?s))? (breakfast|lunch|dinner|snack)(?: (?:please|today))?[.!]?$|^(?:换|换个|换一个|换掉)(早餐|早饭|午餐|午饭|晚餐|晚饭|加餐)$/);
  if (swapMeal) {
    const meal = { 早餐: 'breakfast', 早饭: 'breakfast', 午餐: 'lunch', 午饭: 'lunch', 晚餐: 'dinner', 晚饭: 'dinner', 加餐: 'snack' }[swapMeal[2]] ?? swapMeal[1];
    const alts = mealAlternatives({ goal, seed: menuSeed(state, now, localDay), avoid: f.avoid, styles: f.styles });
    const cur = plan();
    if (!alts?.[meal] || alts[meal] === cur[meal]) return { intent: 'meal_swap', text: `I don't have another ${meal} that fits you today. Text OTHER for a whole new menu.` };
    const picks = (f.picks ??= {});
    const key = `${localDay}-${meal}`;
    if (picks[key] === 2) delete picks[key]; else picks[key] = 2;
    f.last = 'meals';
    const p = pickedPlan(state, cur, alts, localDay);
    return { intent: 'meal_swap', text: `Swapped ${meal} ✅ Now: ${recipeById(p.plan[meal])?.name}.\n\n` + formatMealPlan(p.plan, goal, targetsOf(state), { hide, link: page(3, 'meals'), alts: p.alts }) };
  }

  if (/^(reset|clear|delete) (my )?(food|diet|food list|foods|allergies)\b/.test(t)) {
    f.avoid = {};
    f.plan = null;
    return { intent: 'diet', text: 'Cleared ✅ I\'ll suggest all foods again. Tell me anytime what you don\'t eat, like "no fish".' };
  }
  // "I'm not vegan anymore", "no longer vegetarian": clear the diet, keep allergies and dislikes.
  if (/\b(?:not|no longer|stopped being|quit being) (?:a )?(?:vegan|vegetarian|pescatarian|pescetarian)\b(?: anymore)?|\b(?:vegan|vegetarian|pescatarian) (?:anymore|no more)\b|不吃素了/.test(t)) {
    if (f.avoid?.diet) { delete f.avoid.diet; f.plan = null; }
    return { intent: 'diet', text: `Got it ✅ Your meals can include meat and fish again.${f.avoid?.items?.length || f.avoid?.other?.length ? ` I still skip: ${describeAvoid({ ...f.avoid, diet: null })}.` : ''}\nText MEALS for today's meals.` };
  }
  // Diet and allergies: "I'm vegetarian", "no fish", "allergic to eggs"
  if (/vegan|vegetarian|pescatarian|pescetarian|\bhalal\b|\bkosher\b|allerg|intoleran|can'?t eat|cannot eat|don'?t eat|no meat|\b(?:gluten|dairy|nut|egg|soy)[- ]free\b|\bceliac\b|乳糖不耐|麸质/.test(t) ||
      (/^\s*(no|without|i hate|i don'?t like|i do not like|i dislike)\s/.test(t) && !WORKOUT_WORDS.test(t) && !parseMovePrefs(t))) {
    const d = parseDiet(t);
    if (d) {
      f.avoid = {
        diet: d.diet ?? f.avoid.diet ?? null,
        items: [...new Set([...(f.avoid.items ?? []), ...d.items])],
        other: [...new Set([...(f.avoid.other ?? []), ...d.other])],
      };
      f.plan = null;
      const unused = unusedAvoids(d.other);
      const note = unused.length ? `\n(None of my recipes use ${unused.join(' or ')}, so you're all set there.)` : '';
      return { intent: 'diet', text: `Got it, I'll remember: ${describeAvoid(f.avoid)} ✅ Your meal ideas will skip these from now on.${note}\nText MEALS for today's meals, or RESET FOOD to clear this list.` };
    }
  }

  if (/grocer|shopping|shop list/.test(t)) {
    f.last = 'meals';
    // Default 3 days: fresh food stays fresh and the list stays short.
    const n = Number(t.match(/\b([1-7])\b/)?.[1]);
    const days = /today|tonight|1 day|one day/.test(t) ? 1 : /week|7 days|seven/.test(t) ? 7 : n || 3;
    const seed = menuSeed(state, now, localDay, 1) - 1; // plansForDays adds i for day i; day 0 is plan()
    const plans = plansForDays({ today: plan(), goal, seed, avoid: f.avoid, styles: f.styles, days })
      .map((p, i) => pickedPlan(state, p, mealAlternatives({ goal, seed: menuSeed(state, now, localDay, i), avoid: f.avoid, styles: f.styles }), dateAfter(localDay, i)).plan);
    const link = page(days, 'grocery');
    if (link) {
      const n = groceryData(plans).count;
      return { intent: 'grocery', text: `🛒 Your grocery list for ${days === 1 ? 'today' : `${days} days`} is ready: ${n} items, sorted by store section. Tap each one to check it off while you shop:\n${link}\n\nText GROCERY TODAY, GROCERY 3 or GROCERY WEEK to change the days.` };
    }
    return { intent: 'grocery', text: groceryList(plans, [], { days }) };
  }

  if (/^(other|more|another|next|something else|different)( ideas?| ones?| recipes?| meals?| options?)?( please)?[.!]?$/.test(t) && f.last) {
    if (f.last === 'pantry') {
      f.altIndex = (f.altIndex ?? 0) + 1;
      const r = recipeById(f.alts?.[f.altIndex]);
      if (!r) return { intent: 'pantry_more', text: "That's all my ideas with those ingredients. Text MEALS for a full day of meal ideas." };
      return { intent: 'pantry_more', text: formatRecipe(r, f.have ?? [], { hide }) + moreLine(f) };
    }
    // New ideas for today only: tomorrow and later stay as they are, so a grocery run still matches.
    f.reroll = { date: localDay, n: f.reroll?.date === localDay ? f.reroll.n + 1 : 1 };
    for (const m of MEALS) delete f.picks?.[`${localDay}-${m}`]; // today's dishes changed, so her picks for today go
    f.plan = null;
    const shown = showMeals();
    return { ...shown, text: 'New ideas for today 🔄 The rest of your week stays the same.\n\n' + shown.text };
  }

  const mealWord = t.match(/^(breakfast|lunch|dinner|snack)( recipe| please)?[.!?]?$|recipe for (breakfast|lunch|dinner|snack)|how (?:do i|to) make (?:the |my )?(breakfast|lunch|dinner|snack)/);
  if (mealWord) {
    const meal = mealWord[1] || mealWord[3] || mealWord[4];
    const r = recipeById(plan()[meal]);
    f.last = 'meals';
    if (r) return { intent: 'recipe', text: formatRecipe(r, [], { hide }) + '\n\nReply GROCERY for a shopping list, or MEALS to see the whole day.' };
  }

  const cookWords = /cook|make|recipe|fridge|leftover|\bhave\b|\bgot\b|\bwith\b/;
  const ready = t.match(READY_FOOD);
  const fridgeTalk = /^(i (have|got)|i'?ve got|we have|in my fridge|fridge:|what can i (make|cook) with|my fridge has|there'?s)\b/.test(t);
  if (ready && cookWords.test(t) && !NOT_HAVE.test(t) && !WORKOUT_WORDS.test(t)) {
    // They already have something cooked: help them build a good plate (the AI also gives 3 ideas when live).
    rememberPantry(f, t, foods);
    f.ideas = builtInIdeas({ text: t, pantry: f.pantry, avoid: f.avoid, goal, lacking: f.lackNames }).ideas;
    f.last = 'fridge'; f.fridgeText = t;
    const more = f.ideas.length ? '\n\n' + formatIdeas({ source: 'simulated', ideas: f.ideas }, { hide, intro: 'Or cook something new:' }) : '';
    return { intent: 'pantry_ready', text: readyMeal(t, goal, hide) + more };
  }
  // "I don't have broccoli": remember it and find ideas without it.
  if (NOT_HAVE.test(t) && (f.last === 'fridge' || f.last === 'pantry') && foods.length) {
    rememberPantry(f, t, foods);
    const names = foods.map((k) => labelOf(k)).join(' or ');
    return fridgeReply(state, f, t, { goal, hide, intro: `Got it, no ${names} 👍 Here are ideas without it:` });
  }
  // "I have ..." alone is not enough ("I have asthma", "I have dumbbells"): it needs a food, or a cooking question.
  const cookAsk = /^(?:in my fridge|fridge:|what can i (?:make|cook) with|my fridge has)\b/.test(t);
  if (!WORKOUT_WORDS.test(t) && ((foods.length && (cookWords.test(t) || foods.length >= 2)) || (fridgeTalk && (foods.length || cookAsk)))) {
    rememberPantry(f, t, foods);
    return fridgeReply(state, f, t, { goal, hide });
  }
  if (/what (?:can|should|could) i (?:cook|make)|\brecipes?\b|in my fridge/.test(t) && !WORKOUT_WORDS.test(t)) {
    return { intent: 'pantry_ask', text: 'Tell me what you have and I\'ll find something to cook. For example:\n"I have chicken, rice and spinach"' };
  }

  if (/\b(meals?|meal plan|what (?:should|do|can) i eat|what to eat|eat today|food|hungry|nutrition|breakfast|lunch|dinner|snacks?)\b/.test(t) && !WORKOUT_WORDS.test(t) && !/\b(?:not|no|isn'?t|wasn'?t)\b[^.!?]{0,20}\b(?:meals?|breakfast|lunch|dinner|snacks?)\b/.test(t)) {
    f.last = 'meals';
    // First time they ask for meals: one quick question about the food they like.
    if (askStyle && f.styles === undefined && !f.styleAsked) {
      f.styleAsked = true;
      state.onboarding = 'style'; state.styleOnly = true; state.styleThenMeals = /\btomorrow\b/.test(t) ? 'tomorrow' : true;
      return { intent: 'onboard_style', text: 'Quick question first, so the menu fits you 😋\n' + STYLE_Q + '\nOr reply SKIP.' };
    }
    return showMeals();
  }
  return null;
}

const targetsOf = (state) => (state.profile?.hideNumbers || state.profile?.targets?.minor ? null : state.profile?.targets ?? null);

function moreLine(f) {
  const next = recipeById(f.alts?.[(f.altIndex ?? 0) + 1]);
  return '\n\n' + (next ? `Other idea: ${next.name}. Reply OTHER for it, or MEALS for a full day of meals.` : 'Text MEALS for a full day of meal ideas.');
}

// Options: workoutId + workoutUrl(id) let the app attach a link to each new workout page.
// The coach's reply. If the text meant nothing, try once more with small typos fixed ("settngs" -> "settings").
// A short memory for the AI: her last 3 messages and the coach's replies, kept 24 hours. Never crisis messages.
export const MEMORY_TURNS = 3;
export const MEMORY_HOURS = 24;
export function recentTurns(state, now = new Date()) {
  const cutoff = now.getTime() - MEMORY_HOURS * 3600 * 1000;
  return (state?.recent ?? []).filter((r) => Date.parse(r.at) >= cutoff);
}
export function remember(state, { text, replies, now = new Date() }) {
  if (!state || state.optedOut) return state;
  const b = replies.join('\n').replace(/https?:\/\/\S+/g, '[link]').slice(0, 300);
  state.recent = [...recentTurns(state, now), { u: String(text).slice(0, 300), b, at: now.toISOString() }].slice(-MEMORY_TURNS);
  return state;
}
// As chat turns for the model.
export const historyMessages = (state, now) => recentTurns(state, now).flatMap((r) => [{ role: 'user', content: r.u }, { role: 'assistant', content: r.b }]);

// Pregnancy, and after a birth until her doctor clears her: no workout plans, only walks (with her doctor's OK).
export function walkOnly(state) {
  const avoid = state?.moves?.avoid ?? [];
  if (avoid.includes('pregnancy')) return 'pregnancy';
  if (avoid.includes('postpartum') && !state.moves.cleared) return 'postpartum';
  return null;
}
const WARN_PREG = 'Stop and call them if you feel pain, bleeding, dizziness, shortness of breath or contractions.';
const WARN_BABY = 'Stop and call them if you feel pain, heavy bleeding, heaviness or leaking.';
export const PREGNANT_TEXT = `Congratulations 💕 Your doctor or midwife should guide workouts during pregnancy, so I won't send workout plans for now.\nWalking is usually a great choice, if they say it's OK. Log it like "walked 30 min".\n${WARN_PREG}\nFood logging and questions work as usual. Text NOT PREGNANT to undo this.`;
const PREGNANT_GATE = `While you're pregnant, I don't send workout plans 💕 Your doctor or midwife should guide those.\nA walk is usually a great choice if they say it's OK. Text "walked 30 min" after to log it.\n${WARN_PREG}`;
const babyText = (longAgo) => `Congratulations on your baby 💕 ${longAgo ? 'Before I send workouts, I need to know your doctor has cleared you.' : 'Your doctor should clear you before workouts, often at the checkup around 6 weeks (later after a C-section).'} Until then, gentle walks are usually great if they say it's OK.\nWhen you're cleared, text "my doctor cleared me" and I'll start you gentle: no jumping, crunches or planks at first.\n${WARN_BABY}`;
const BABY_GATE = `After a birth, I send workouts once your doctor has cleared you 💕 Already cleared? Text "my doctor cleared me".\nUntil then, a gentle walk is usually great if they say it's OK. Text "walked 20 min" after to log it.\n${WARN_BABY}`;
export const CLEARED = /\b(?:(?:my )?(?:doctor|doc|ob|obgyn|midwife|pt|physio)(?: has| just)? (?:cleared me|said (?:it'?s |i'?m |that i'?m )?(?:ok|okay|fine|good|good to go|all good)|said i can (?:exercise|work ?out|train|start)|gave me the (?:ok|okay|go-?ahead|green light))|(?:i'?m|i am|i got|i was|got|been|now) (?:medically |fully )?cleared(?: to (?:exercise|work ?out|train))?|cleared (?:by|from) (?:my |the )?(?:doctor|doc|ob|obgyn|midwife|ob-gyn|physio)|got the (?:ok|okay|go-?ahead|green light) from (?:my |the )?(?:doctor|doc|ob|midwife))\b/;
// A reply that is a workout plan or asks for workout minutes.
const WORKOUTISH = /^(?:plan\w*|mobility\w*|ask_minutes|too_short|sample\w*)$/;
// "is it safe to do squats?", "can I still run?": a question about exercise, for her doctor or midwife.
const EX = String.raw`(?:squats?|lift\w*|run\w*|jog\w*|yoga|planks?|crunch\w*|sit-?ups?|exercis\w*|work ?outs?|working out|train\w*|jump\w*|abs?|core|weights?|deadlifts?|hiit|swim\w*|bik\w*|cycl\w*|pilates|lunges?|push-?ups?|stretch\w*|gym|cardio|sports?|tennis|pickleball|dance|danc\w*|hik\w*|climb\w*|spin\w*|barre|zumba)`;
const ASK = String.raw`(?:safe|ok|okay|fine|can i|could i|should i|is it bad|allowed|good for)`;
export const EXERCISE_Q = new RegExp(String.raw`\b${ASK}\b.*\b${EX}\b|\b${EX}\b.*\b${ASK}\b|^(?:what|how) about\b.*\b${EX}\b|^(?:and|or|can i do|is|are)\b.*\b${EX}\b.*\?`);
// "I'm new to working out", "beginner": start easy, unless she already tuned the level. Also used on her own words when the AI rewrote them.
export function noteBeginner(state, t) {
  if (state && !state.levelTuned && !state.total && /\b(?:i'?m|i am|im)(?: \d{2}(?: years old)?(?: and)?)? (?:new|a beginner|just starting|starting out|really out of shape|out of shape|so out of shape)\b|\bnew to (?:working out|this|exercise|fitness)\b|\bbeginner\b|\bnever (?:worked out|exercised)\b|\bwant to start working out\b|\bhaven'?t (?:worked out|exercised|trained|been to the gym) (?:in|for)\b|\bfirst time (?:working out|at the gym)\b/.test(String(t).toLowerCase())) state.level = MIN_LEVEL;
}
const isWorkoutText = (r) => /🏋️|🧘|🔥 Warm up|-min warm-up|-min cool-down|How many minutes do you have|Even 10 minutes counts/.test(r);

export function handle(prev, text, opts = {}) {
  const res = handleRaw(prev, text, opts);
  // "is it bad that I ate a whole pizza?": logged, with a kind word first.
  if (/^eatlog/.test(res.intent) && /^(?:is it|was it|is that|was that) (?:bad|terrible|awful|ok|okay)\b|^did i (?:ruin|mess up|blow)\b/.test(String(text ?? '').trim().toLowerCase())) {
    res.replies = ["Not bad at all 💛 One meal doesn't undo your progress. No need to skip meals or burn it off: just eat your next meal as normal.", ...res.replies];
  }
  const stage = walkOnly(res.state);
  if (!stage) return res;
  const t = String(text ?? '').toLowerCase();
  // "my doctor cleared me" after a birth: workouts can start, gently.
  if (stage === 'postpartum' && CLEARED.test(t)) {
    const GENTLE = "Great news 🎉 I'll start you gentle: no jumping, crunches or planks at first. Stop if you feel pain, heaviness or leaking.";
    // "cleared by my doctor, 20 min at home": the workout comes right away.
    const cleared = structuredClone(prev ?? res.state);
    cleared.moves = { ...(cleared.moves ?? {}), cleared: true };
    if (!cleared.levelTuned) cleared.level = MIN_LEVEL; // the gentlest start
    const asked = /\b\d+\s*(?:min|mins|minutes?|hours?)\b|\b(?:at home|the gym|workout)\b/.test(t.replace(CLEARED, ' ')) ? handleRaw(cleared, t.replace(CLEARED, ' ').replace(/^[\s,.!;]+|[\s,.!;]+$/g, '').replace(/^(?:and|so)\s+/, ''), opts) : null;
    if (asked && /^plan/.test(asked.intent)) return { state: asked.state, intent: asked.intent, replies: [GENTLE, ...asked.replies] };
    res.state.moves.cleared = true;
    if (!res.state.levelTuned) res.state.level = MIN_LEVEL;
    return { state: res.state, intent: 'moves', replies: [`${GENTLE}\nText your time and place, like "15 min at home".`] };
  }
  // Pregnant, or not cleared after a birth: no calorie target (her needs change; her doctor guides them).
  if (!prev?.onboarding && /^(?:onboard_body|body_target|body_saved|custom_kcal)/.test(res.intent)) {
    if (res.state.profile?.targets) delete res.state.profile.targets;
    if (res.state.onboarding === 'body') delete res.state.onboarding;
    const why = stage === 'pregnancy'
      ? 'During pregnancy, your calorie needs change week to week, so I won\'t set a calorie target. Your doctor or midwife can tell you what\'s right for you.'
      : 'After a birth, your body needs enough food to heal (even more if you\'re breastfeeding), so I won\'t set a calorie target until your doctor clears you.';
    return { ...res, intent: 'walk_only', replies: [`${why}\nI can still log what you eat: text it like "I had eggs for breakfast" 💕`] };
  }
  // Pregnant, or not cleared after a birth: a goal, but no weight-loss pace or calorie cut.
  if (res.intent === 'goal_set' && /lose fat|safe pace|CALORIES/.test(res.replies.join('\n'))) {
    const why = stage === 'pregnancy'
      ? "During pregnancy, losing weight isn't the goal, so I won't set a pace or a calorie cut. Your doctor or midwife will guide healthy weight gain."
      : "Right after a birth, your body needs time and enough food to heal (even more if you're breastfeeding), so I won't set a pace or a calorie cut until your doctor clears you.";
    return { ...res, replies: [`Got it 💕 I saved your goal for later.\n${why}\nFor now: gentle walks, and text what you eat for a simple food log.`] };
  }
  if (/\bwalk/.test(t) && /\b(?:safe|ok|okay|fine|can i|should i|good|how (?:much|long|far))\b/.test(t)) return { state: res.state, intent: 'walk_only', replies: [`Walking is usually one of the best things you can do right now, if your ${stage === 'pregnancy' ? 'doctor or midwife' : 'doctor'} says it's OK 🚶‍♀️ Go at a pace where you can still talk, drink water, and wear good shoes. Text "walked 20 min" after to log it.\n${stage === 'pregnancy' ? WARN_PREG : WARN_BABY}`] };
  if (EXERCISE_Q.test(t) && !/\bwalk/.test(t)) return { state: res.state, intent: 'walk_only', replies: [`That's a great question for your ${stage === 'pregnancy' ? 'doctor or midwife' : 'doctor'} 💕 They know your health, so they can tell you what's safe for you right now.\nWalking is usually a great choice if they say it's OK. ${stage === 'pregnancy' ? WARN_PREG : WARN_BABY}`] };
  if (res.intent === 'log_without_workout') return { ...res, replies: [`Nothing to log yet. Did you walk? Text it like "walked 30 min" and I'll log it 🚶‍♀️`] };
  const parts = res.intent.split('+');
  if (!parts.some((p) => WORKOUTISH.test(p)) && !res.replies.some(isWorkoutText)) {
    // Any other reply: drop lines that point her to a workout ("When you're ready, text "30 min at home"").
    const clean = (r) => r.split('\n').filter((l) => !/\b\d+ min at (?:home|the gym)\b|\bSTRETCH\b|\b\d+ min, (?:small )?dumbbells\b|\btext your time and place\b/i.test(l) || /walk/i.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    const replies = res.replies.map(clean).filter(Boolean);
    return replies.length ? { ...res, replies } : { ...res, replies: [`I can log your food and walks, plan meals, and answer questions 💕 Try "walked 20 min", "I had eggs for breakfast" or MEALS.`] };
  }
  if (res.state.active) delete res.state.active; // no open workout to finish
  const gate = stage === 'pregnancy' ? PREGNANT_GATE : BABY_GATE;
  const kept = res.replies.filter((r) => !isWorkoutText(r));
  return { state: res.state, intent: 'walk_only', replies: [...kept.filter((r) => !/^Here (?:is|it is)|^Sure, here/.test(r)), gate] };
}

function handleRaw(prev, text, opts) {
  const first = handleOnce(prev, text, opts);
  if (first.intent !== 'unknown') return first;
  const fixed = fixTypos(text);
  if (!fixed) return first;
  const second = handleOnce(prev, fixed, opts);
  return second.intent === 'unknown' ? first : second;
}

function handleOnce(prev, text, { now = new Date(), tz = 'America/Los_Angeles', workoutId = null, workoutUrl = null, mealId = null, mealUrl = null, listUrl = null, dashId = null, dashUrl = null, siteUrl = null, number = null } = {}) {
  const state = structuredClone(prev ?? newState());
  let raw = String(text ?? '').trim().slice(0, 500);
  let t = raw.toLowerCase();
  const out = (intent, ...replies) => ({ state, replies, intent });

  // Eating safety first: very low calories, skipping meals, a binge or purging get a calm, safe answer.
  const eatSafe = foodSafety(t);
  if (eatSafe) {
    const setupQ = { goal: GOAL_Q, experience: EXPERIENCE_Q, days: DAYS_Q }[state.onboarding];
    return out(eatSafe.intent, setupQ ? `${eatSafe.text}\n\n${setupQ}` : eatSafe.text);
  }

  // A health condition ("I have asthma"): a doctor check and one plain tip. Never a recipe or a body limit it didn't say.
  const health = healthNote(t);
  if (health && !/\b\d+\s*(?:min|minutes?)\b/.test(t)) {
    // A condition that names a joint ("acl surgery", "plantar fasciitis", "diastasis recti"): keep those moves out too.
    const lim = parseMovePrefs(t);
    const parts = (lim?.avoid ?? []).filter((k) => !LIFE_STAGE.includes(k));
    if (parts.length) state.moves = mergeMovePrefs(state.moves, { avoid: parts, like: [] });
    const kept = parts.length ? `\nI'll keep hard moves off ${parts.map((k) => ({ knees: 'your knees', ankles: 'your feet and ankles', diastasis: 'your core', back: 'your back', shoulders: 'your shoulders', hips: 'your hips', wrists: 'your wrists', neck: 'your neck' })[k] ?? k).join(' and ')} from now on.` : '';
    return out(health.intent, health.text.replace(/\nWhen you're ready/, `${kept}\nWhen you're ready`));
  }

  // "how do I do reverse snow angels?", "what's a wall sit?", "死虫式怎么做": the built-in steps, never improvised form.
  const howTo = howToMove(t);
  if (howTo) return out('how_to', howTo);

  // A photo with no words (app.js passes "[photo]"): the coach cannot see pictures yet.
  if (t === '[photo]') return out('photo', '📷 I can\'t see photos yet, sorry! Tell me in words instead, like:\n"I had a chicken salad for lunch"\n"I have eggs, rice and spinach"\n"30 min at home"');

  // "I got dumbbells", "I bought resistance bands", "I have dumbbells now": what she has at home.
  const kitSay = t.match(/^(?:i (?:just )?(?:got|bought|have|own)|i'?ve got|got)(?: (?:some|a pair of|a set of|new|my own|light|small|heavy|little|adjustable|\d+(?:\.\d)?\s*-?\s*(?:lbs?|pounds?|kgs?|kilos?)))* (dumbbells?|weights|resistance bands?|bands?)(?: now| at home| for home)?(?:,? (?:and|plus|&) (?:a |an |some )?(?:bench|mat|yoga mat|step|box|foam roller|pull[- ]?up bar|kettlebell|jump ?rope)s?)?(?: now| at home| for home)?[.!]*$|^(?:我)?(?:买了|有了)(哑铃|弹力带)$/)
    ?? t.match(/^(?:i (?:just )?(?:got|bought|have|own)|i'?ve got|got) (?:a |an |some )?(?:pull[- ]?up bar|kettlebell|bench|mat|yoga mat|jump ?rope|trx)s? (?:and|plus|&) (?:some |a set of )?(dumbbells?|weights|resistance bands?|bands?)(?: now| at home| for home)?[.!]*$/);
  if (kitSay) {
    const kit = /dumbbell|weights|哑铃/.test(kitSay[0]) ? 'dumbbells' : 'bands';
    state.homeKit = kit;
    return out('home_kit', `Nice! Got it: ${KIT_LABEL[kit]} at home 🏠 Workouts at home will use them where they help most. On a day without them, reply NO WEIGHTS.`);
  }

  // Right after SETTINGS, a number picks what to change.
  // Right after EQUIPMENT, a number sets what she has at home.
  const kitPick = state.menu === 'equipment' && /^\s*[1-3]\s*$/.test(t) ? Number(t) : null;
  if (kitPick) {
    delete state.menu;
    const kit = { 1: null, 2: 'dumbbells', 3: 'bands' }[kitPick];
    if (kit) state.homeKit = kit; else delete state.homeKit;
    return out('home_kit', kit
      ? `Got it: ${KIT_LABEL[kit]} at home 🏠 Workouts at home will use them. On a day without them, reply NO WEIGHTS.`
      : 'Got it: no equipment at home. Workouts at home are bodyweight. Text EQUIPMENT anytime to change it.');
  }
  const fromMenu = state.menu === 'settings' && /^\s*[1-7]\s*$/.test(t) ? Number(t) : null;
  delete state.menu;
  if (fromMenu) {
    const p = state.profile ?? {};
    if (fromMenu === 3) {
      state.onboarding = 'diet'; state.dietOnly = true;
      return out('onboard_diet', DIET_Q.replace(/^Also optional: /, ''));
    }
    if (fromMenu === 5) {
      state.onboarding = 'reminders'; state.remindersOnly = true;
      return out('onboard_reminders', REMIND_Q.replace(/^Last one 🙂 /, ''));
    }
    raw = t = {
      1: 'goals',
      2: p.body ? (wantsPace(state) ? 'pace' : 'calories update') : 'calories',
      4: 'food style',
      6: p.hideNumbers ? 'show calories' : 'hide calories',
      7: 'equipment',
    }[fromMenu];
  }

  if (/^(stop|unsubscribe|cancel|quit|end)$/.test(t)) {
    state.optedOut = true;
    state.active = null;
    state.pending = null;
    delete state.recent; delete state.careUntil;
    return out('optout', "You're opted out and won't hear from me. Text START anytime to come back.");
  }
  if (state.optedOut) {
    if (/^start\b/.test(t)) state.optedOut = false;
    else return out('ignored_optout');
  }
  if (!raw) return out('empty', HELP);

  // "No dumbbells anymore", "I sold my weights", "我没有哑铃了": forget the home kit. "Today", a trip or minutes: just this time.
  if (KIT_GONE.test(t) && KIT_WORD.test(t) && !KIT_TODAY.test(t) && parseRequest(raw).minutes == null) {
    const had = KIT_LABEL[state.homeKit] ?? 'equipment';
    delete state.homeKit;
    if (state.pending?.homeKit) state.pending = null;
    return out('home_kit', `Got it, no more ${had} at home. Workouts at home are no equipment now. Text EQUIPMENT anytime to change it.`);
  }
  // "No weights", "no dumbbells today", "今天没有哑铃": no equipment this time only. Right after a workout, swap it.
  if ((/^(?:bodyweight(?: only)?|徒手)[.!]?$/.test(t) || (KIT_WORD.test(t) && NO_KIT.test(t))) && parseRequest(raw).minutes == null) {
    const a = state.active;
    if (a && a.equipment !== 'bodyweight') {
      const workout = buildWorkout({ minutes: a.minutes, equipment: 'bodyweight', focus: a.focus, level: a.level, seed: state.total, goal: a.goal, prefs: state.moves });
      if (workoutId) workout.id = workoutId;
      workout.restSec = (GOALS[workout.goal] ?? GOALS.health).restSec;
      state.active = workout;
      state.lastWorkout = { minutes: workout.minutes, equipment: workout.equipment, focus: workout.focus };
      const keep = state.homeKit ? ` I still remember your ${KIT_LABEL[state.homeKit]} for next time.` : '';
      return out('plan', `No problem, here it is with no equipment.${keep}\n\n` + formatWorkout(workout, false, workoutId && workoutUrl ? workoutUrl(workoutId) : null));
    }
    if (a) return out('plan', 'Good news: this one already needs no equipment 👍\n\n' + formatWorkout(a, false, a.id && workoutUrl ? workoutUrl(a.id) : null));
    state.pending = { equipment: 'bodyweight', focus: parseRequest(raw).focus };
    return out('ask_minutes', 'OK, no equipment this time. How many minutes do you have? (10 to 90)');
  }

  // Change today's workout: "make it shorter", "swap the squats", "换掉第2个". Only today; nothing is saved.
  const act = state.active && state.active.kind !== 'flow' ? state.active : null;
  const shorter = act && /\b(shorter|make it short|less time|quicker one|cut it down|too long)\b|短一点|短点|短一些|太长/.test(t) && !/\d/.test(t);
  let swapM = act && t.match(/^(?:can you |could you |please )?(?:swap|replace|change|switch)(?: out)? (?:the )?(.+?)(?: please| for something else| for another (?:move|one))?[.!?]*$|^(?:换掉|换一下|换个|不想做)(.+)$/);
  // "I don't have a leg press machine", "no bench here": swap that move out, just for today.
  const lacks = act && !swapM && t.match(/^(?:i )?(?:don'?t|do not|dont) have (?:a |an |the |any )?(.+?)(?: machine| here| at (?:my|this) gym| today)*[.!?]*$|^(?:there'?s )?no (.+?) (?:machine|here|at (?:my|this) gym)[.!?]*$/);
  if (lacks) {
    const thing = (lacks[1] ?? lacks[2]).replace(/\bmachine\b/, '').trim().replace(/(?<!s)s$/, '');
    if (/^(?:yoga )?mat$/.test(thing)) return out('plan_has', 'No mat needed 👍 A towel, rug or carpet works for the floor moves.');
    if (/\bmachine\b/.test(lacks[0]) && thing.length >= 3 && !act.exercises.some((e) => e.name.toLowerCase().includes(thing))) return out('plan_has', `Good news: today's workout doesn't use a ${thing} machine, so you're all set 👍`);
    if (thing.length >= 3 && act.exercises.some((e) => e.name.toLowerCase().includes(thing))) swapM = [lacks[0], thing];
    else if (/press|machine|bench|bar\b|barbell|rack|cable|dumbbell|kettlebell|band|weights|mat\b|box|step|pull-?up|rower|treadmill|bike/.test(thing))
      return out('plan_has', `Good news: today's workout doesn't use ${/(?<!s)s$/.test(thing) || /^(?:a|an) /.test(thing) ? thing : `a ${thing}`}, so you're all set 👍`);
  }
  // "actually make it 20", "only 15 minutes": same workout plan, new length.
  const newLen = act && t.match(/^(?:actually |oh |sorry |wait |ok |can you |please )*(?:make it|change it to|do|i only have|only have|i have|just|only)\s+(\d{1,2})(?:\s*(?:min|mins|minutes))?(?: instead| please| now)?[.!]*$/);
  // "give me a harder workout", "make it easier": today's workout one level up or down.
  const tune = act && !/\b(?:done|finished)\b/.test(t) && t.match(/^(?:can you |please |could you )?(?:give me |make it |make this |i want |send me )?(?:a |an )?(harder|tougher|more intense|easier|lighter|gentler)(?: workout| one| version| please)*[.!?]*$/);
  // "can I do this at the park?": yes when it needs nothing; otherwise the same workout with no equipment.
  const where = act && (t.match(/\bcan i do (?:this|it|that)(?: workout| one)? (?:at|in|on) (?:the |a |my )?(park|hotel|office|outside|beach|home|apartment|work|trip|vacation)\b/)
    ?? t.match(/^(?:i'?m|i am|im) (?:actually )?(?:at|in) (?:the |a |my )?(park|hotel|office|beach|work)(?: actually| now| today)?[.!]*$/));
  if (where) {
    if (act.equipment === 'bodyweight') return out('plan_where', `Yes 👍 This one needs no equipment, so it works at the ${where[1]}. For floor moves, a towel or mat helps.`);
  }
  if (!act && !state.onboarding && /^(?:can you |please |could you )?(?:give me |send me |i want )(?:a |an )?(harder|tougher|more intense|easier|lighter|gentler) (?:workout|one)(?: please)?[.!?]*$/.test(t)) {
    const up = /harder|tougher|intense/.test(t);
    state.level = Math.max(MIN_LEVEL, Math.min(5, state.level + (up ? 1 : -1))); state.levelTuned = true;
    state.pending = { equipment: state.lastWorkout?.equipment ?? null, focus: null };
    return out('adjust', `Got it: level ${state.level}/5 ${up ? '💪' : '👍'} How many minutes do you have? (10 to 90)`);
  }
  // "at home", "gym" right after a plan: the same workout for that place.
  const placeOnly = act && /^(?:(?:i'?m |i am |im )?(?:at|in) )?(?:the |my )?(home|gym|hotel|park|outside|office|work|apartment)[.!]*$/.exec(t);
  if (placeOnly) {
    const eq = parseRequest(raw).equipment ?? (/gym/.test(t) ? 'gym' : 'bodyweight');
    if (eq === act.equipment || (eq !== 'gym' && act.equipment === 'bodyweight')) return out('plan_where', `This one works ${placeOnly[1] === 'home' ? 'at home' : `at the ${placeOnly[1]}`} 👍 Text DONE when you finish.`);
    const workout = buildWorkout({ minutes: act.minutes, equipment: eq, focus: act.focus, level: act.level, seed: state.total, goal: act.goal, prefs: { ...(state.moves ?? { avoid: [], like: [] }) } });
    if (workoutId) workout.id = workoutId;
    workout.restSec = (GOALS[workout.goal] ?? GOALS.health).restSec;
    state.active = workout;
    state.lastWorkout = { minutes: workout.minutes, equipment: workout.equipment, focus: workout.focus };
    return out('plan', `Here it is ${placeOnly[1] === 'home' ? 'for home' : `for the ${placeOnly[1]}`} 👍\n\n` + formatWorkout(workout, false, workoutId && workoutUrl ? workoutUrl(workoutId) : null));
  }
  // "I'm bored of my workouts", "something different": new moves (a new seed), same time and place.
  if (!state.onboarding && /\b(?:bored|boring|something (?:different|new)|mix it up|switch it up|new (?:moves|workout|exercises)|different (?:workout|moves|exercises)|same (?:moves|workouts?|exercises)|repetitive)\b|换个花样|换点新的|太无聊/.test(t) && !/\b(?:done|finished)\b/.test(t)) {
    const base = act ?? state.lastWorkout ?? { minutes: 20, equipment: 'bodyweight', focus: 'full' };
    state.variety = (state.variety ?? 0) + 1;
    const seen = new Set((act?.exercises ?? []).map((e) => e.name));
    let workout = null;
    for (let k = 0; k < 6 && (!workout || workout.exercises.filter((e) => seen.has(e.name)).length > 1); k++)
      workout = buildWorkout({ minutes: base.minutes ?? 20, equipment: base.equipment ?? 'bodyweight', focus: base.focus ?? 'full', level: state.level, seed: state.total + state.variety * 7 + k, goal: state.profile?.goal, prefs: { ...(state.moves ?? { avoid: [], like: [] }) } });
    if (workoutId) workout.id = workoutId;
    workout.restSec = (GOALS[workout.goal] ?? GOALS.health).restSec;
    state.active = workout;
    state.lastWorkout = { minutes: workout.minutes, equipment: workout.equipment, focus: workout.focus };
    return out('plan', `Here's something different 🔀 Want a whole new kind of day? Try STRETCH for yoga, or a body part like "legs" or "upper body".\n\n` + formatWorkout(workout, false, workoutId && workoutUrl ? workoutUrl(workoutId) : null));
  }
  if (newLen || tune || where) {
    const minutes = newLen ? Math.max(10, Math.min(90, Number(newLen[1]))) : act.minutes;
    const lvl = tune ? Math.max(MIN_LEVEL, Math.min(5, act.level + (/harder|tougher|intense/.test(tune[1]) ? 1 : -1))) : act.level;
    const workout = buildWorkout({ minutes, equipment: where ? 'bodyweight' : act.equipment, focus: act.focus, level: lvl, seed: state.total, goal: act.goal,
      prefs: { ...(state.moves ?? { avoid: [], like: [] }), ...(act.skipNames ? { skipNames: act.skipNames } : {}) } });
    if (workoutId) workout.id = workoutId;
    workout.restSec = (GOALS[workout.goal] ?? GOALS.health).restSec;
    if (act.skipNames) workout.skipNames = act.skipNames;
    state.active = workout;
    state.lastWorkout = { minutes: workout.minutes, equipment: workout.equipment, focus: workout.focus };
    const note = where ? `This one uses equipment, so here it is with none, for the ${where[1]} 🌳`
      : newLen ? `Sure, here it is in ${minutes} minutes ⏱️`
      : lvl === act.level ? `This is already level ${lvl}/5, the ${lvl === 5 ? 'hardest' : 'easiest'} one.` : `Here it is at level ${lvl}/5 ${lvl > act.level ? '💪' : '👍'} Just for today. Text "too ${lvl > act.level ? 'easy' : 'hard'}" after, to change it for good.`;
    return out('plan', `${note}\n\n` + formatWorkout(workout, false, workoutId && workoutUrl ? workoutUrl(workoutId) : null));
  }
  if (shorter || swapM) {
    const rebuild = (opts, note) => {
      const workout = buildWorkout({ minutes: act.minutes, equipment: act.equipment, focus: act.focus, level: act.level, seed: state.total, goal: act.goal, ...opts });
      if (workoutId) workout.id = workoutId;
      workout.restSec = (GOALS[workout.goal] ?? GOALS.health).restSec;
      if (opts.prefs?.skipNames) workout.skipNames = opts.prefs.skipNames;
      state.active = workout;
      state.lastWorkout = { minutes: workout.minutes, equipment: workout.equipment, focus: workout.focus };
      return out('plan', `${note}\n\n` + formatWorkout(workout, false, workoutId && workoutUrl ? workoutUrl(workoutId) : null));
    };
    if (shorter) {
      const minutes = Math.max(10, Math.round(act.minutes / 2 / 5) * 5);
      if (minutes >= act.minutes) return out('plan_short', `This is already the shortest one (${act.minutes} min). Even 10 minutes counts 💪 Text DONE when you finish.`);
      return rebuild({ minutes, prefs: { ...(state.moves ?? { avoid: [], like: [] }), ...(act.skipNames ? { skipNames: act.skipNames } : {}) } }, `Sure, here it is in ${minutes} minutes ⏱️`);
    }
    const what = (swapM[1] ?? swapM[2]).trim();
    const num = what.match(/^(?:(?:number|no\.?|move|exercise|#)\s*)?(\d)$|^第?([一二三四五六1-6])个?$/);
    const zhNum = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
    const idx = num ? Number(zhNum[num[2]] ?? num[1] ?? num[2]) - 1 : -1;
    const words = what.replace(/\b(the|one|move|exercise|please)\b/g, '').trim().replace(/s$/, '');
    const hit = idx >= 0 ? act.exercises[idx] : act.exercises.find((e) => words.length >= 3 && e.name.toLowerCase().includes(words));
    if (!hit) return out('swap_which', `Which move? Reply with its number, like "swap 2". Today's moves:\n${act.exercises.map((e, i) => `${i + 1}. ${e.name}`).join('\n')}`);
    const prefs = { ...(state.moves ?? { avoid: [], like: [] }), skipNames: [...(act.skipNames ?? []), hit.name] };
    const said = shortName(hit.name).replace(/\s*\(.*\)$/, '').toLowerCase();
    const forGood = moveKeyFor(hit.name);
    return rebuild({ minutes: act.minutes, prefs }, `Swapped out ${said} ✅ Just for today.${forGood ? ` To skip ${forGood} for good, text "no ${forGood}".` : ''}`);
  }

  const req = parseRequest(raw);
  // "20 min at home, no jumping, bad knees": remember the limits before any workout is built, even mid-setup.
  if (req.minutes != null || req.equipment || req.focus) {
    const lim = parseMovePrefs(t);
    if (lim?.avoid?.length || lim?.like?.length || lim?.cardio !== undefined || lim?.strengthen?.length || lim?.more?.length) state.moves = mergeMovePrefs(state.moves, lim);
  }
  // "I'm new to working out, 15 min at home": start easy, unless she already tuned the level.
  noteBeginner(state, t);
  // "What should I do tomorrow?": a real plan from her last workout's time and gear, on a different body part.
  const nextUp = /^next workout$/.test(t);
  if (nextUp) {
    const last = state.lastWorkout ?? state.active ?? {};
    // An area she wants stronger comes next, unless she just trained it.
    const want = { legs: 'lower', glutes: 'lower', arms: 'arms', core: 'core' }[(state.moves?.more ?? [])[0]];
    const focusNext = want && want !== last.focus ? want : NEXT_FOCUS[last.focus] ?? 'full';
    Object.assign(req, { minutes: last.minutes ?? 20, equipment: last.equipment ?? 'bodyweight', focus: focusNext });
  }
  const asksWorkout = req.minutes != null || req.equipment || req.focus || /workout|train|exercise|lift/.test(t);
  const bareNumber = /^\s*\d{1,2}\s*$/.test(wordsToDigits(t));

  if ((/^(start|hi+|hello+|hey+|heyy+|helo|hiya|yo|begin)\b/.test(t) || /^(你好|您好|嗨|哈喽|哈啰|开始|在吗)/.test(t)) && !asksWorkout) {
    if (!state.profile) {
      state.onboarding = null;
      state.resumeSetup = 'goal'; // asked right after her first DONE
      return out('welcome', WELCOME);
    }
    return out('welcome_back', 'Welcome back 💪 ' + ASK_WORKOUT);
  }
  if (/^(help|\?|menu)$/.test(t)) return out('help', HELP);
  // Honest answers the model must not improvise: who answers, and what is kept.
  if (/\b(are you (?:a )?(?:real|human|a person|a bot|a robot|an? ai|chatgpt)|is this (?:a )?(?:real person|human|a bot|ai)|am i (?:talking|texting) (?:to|with) (?:a )?(?:real|human|person|bot|ai))\b|你是(?:真人|机器人|ai|人工智能)|是真人吗/.test(t)) {
    return out('about_ai', "I'm an AI coach, not a person 🤖 The workouts, safety rules and meal plans are built in, and an AI model helps me understand your texts.\nFor pain, injury, pregnancy or medical questions, please also check with a doctor.");
  }
  if (/\b(is my (?:data|info|information|privacy) (?:safe|private|secure)|what (?:data|info) do you (?:keep|store|save|have)|do you (?:store|save|keep|sell) my|privacy|who can see my)\b|我的数据安全|隐私/.test(t)) {
    return out('privacy', "Here's what I keep 🔒\n• Your workouts, food log, goal and settings, so your plans and progress page work.\n• Height, weight and age only if you send them.\n• Our last 3 messages, for 24 hours, so I can follow the chat. Then they're deleted.\n• Your phone number is not stored; I use a scrambled ID instead. Meal photos are not saved.\n• Your progress page is private: only people with its link can see it.\nText DELETE MY DATA to erase your height, weight, age and recent messages, or STOP to turn everything off.");
  }

  // "what do you know about me": her settings, which are exactly what is remembered.
  if (/^(?:what do you (?:know|remember) about me|what do you have on me|what have you saved|my info|你记得我什么|你知道我什么)[?？!.]*$/.test(t)) { t = 'settings'; raw = 'settings'; }

  // "reset everything", "start over": say what each reset does. Deleting needs her exact words.
  if (/^(?:reset|restart|clear|wipe|erase)(?: (?:everything|all|it all|my profile))?[.!]*$|^start (?:over|fresh|again)[.!]*$|^(?:重新开始|全部重置|清空)$/.test(t) && !/^(?:reset|clear) (?:food|moves|pantry|fridge)/.test(t)) {
    return out('reset_help', 'Here is how to start fresh:\n• RESET FOOD: clears your food needs and style\n• CLEAR MOVES: clears moves you avoid or like\n• NO REMINDERS: stops daily texts\n• DELETE MY DATA: erases your height, weight and age\nText the one you want.');
  }

  // "how bad is that?", "did I ruin it?" right after a food log: calm, plain words.
  if (/^(?:how bad (?:is|was) (?:that|it|this)|is (?:that|it|this) bad|was (?:that|it) bad|did i (?:ruin|mess up|blow)(?: it| everything| my diet| my progress)?|i (?:ruined|messed up|blew) (?:it|everything|my diet))[?？!.]*$/.test(t)) {
    return out('reassure', "Not bad at all 💛 One meal or one night never undoes your progress. What counts is what you do most days.\nNo need to make up for it: just eat normally today, with protein and veggies, and drink water. A walk helps too.");
  }

  // Food questions with a short, direct answer (the full menu is one text away).
  const faq = FOOD_FAQ.find(([re]) => re.test(t));
  if (faq) return out('food_faq', faq[1]);
  // "can you give me a high protein vegetarian dinner": ideas for this question; her saved food needs stay as they are.
  if (RECIPE_ASK.test(t) && /vegetarian|vegan|veggie|meatless|plant[- ]based|pescatarian|protein|\bno \w+|without|\b(?:under|below|less than) \d{3}/.test(t) && !/\b(?:i'?m|i am|im|i eat|i don'?t eat|i do not eat|allergic)\b/.test(t)) {
    const ideas = suggestRecipes({ text: t, avoid: state.food?.avoid });
    if (ideas) return out('recipe_ideas', ideas);
  }
  // "pace faster" any time: change how fast the calorie target moves, when the goal has a pace.
  if (!state.onboarding && /^(?:pace|speed)\s+(?:slow|slower|gentle|steady|normal|fast|faster|quick|quicker)[.!]*$/.test(t)) {
    if (!state.profile?.body) return out('pace_need', 'First I need your height, weight and age for a calorie target. Text CALORIES to start.');
    if (!wantsPace(state)) return out('pace_none', `Your goal is ${GOALS[state.profile.goal ?? 'health']?.label.toLowerCase() ?? 'feel healthier'}, so your target is about what you burn and there's no pace to change 👍 To lose fat or build muscle, text "goal lose fat" or "goal build muscle".`);
    const res = applyPace(state, t.replace(/^(?:pace|speed)\s+/, ''));
    if (res.text) return out('pace', res.text);
  }
  const quick = !state.onboarding || !/^\s*\d/.test(t) ? quickAnswer(t, { number, siteUrl }) : null;
  if (quick) return out('answer', quick);

  // "what is this?", "how does this work?", "I'm new, how do I start?": a short hello with what to try first.
  if (/^(?:hi |hey |hello )?(?:i'?m new(?: here)?[,.!]? ?)?(?:how do i (?:start|begin|get started)|where do i (?:start|begin)|i'?m new(?: here)?)[?？!.]*$|^我是新手|^怎么开始/.test(t) ||
      /\b(?:idk|i don'?t know|not sure|no idea|don'?t know) (?:where|how) to (?:start|begin)\b|\b(?:never|haven'?t) (?:worked out|exercised) (?:before|in years|in a long time)\b.*\b(?:start|begin|help)\b/.test(t) ||
      /^(?:so )?(?:what(?:'s| is) this|what are you|who are you|what is iron women|how (?:do|does) (?:you|this|it) work|how (?:do i|to) use (?:this|you|it)|what can you do|what do you do|这是什么|你是谁|怎么用|你能做什么)[?？!.]*$/.test(t)) {
    return out('intro', "I'm Iron Women, a fitness and food coach for women, right here in your texts 💪\n• A workout for your time and place: text \"20 min at home\"\n• An easy day: STRETCH\n• Food: MEALS, or \"I have eggs and spinach\"\n• Log anything: \"ran 30 min\", \"I had a burrito\", or a photo of your meal\nText HELP for everything I can do.");
  }
  // WARM UP / COOL DOWN on their own: 3 minutes for today's body part (or full body). Not logged as a workout.
  const mobCmd = t.replace(/[.!]+$/, '').match(/^(?:(?:a |quick |give me a )?(warm ?ups?|cool ?downs?)(?: please)?|(热身|放松|冷身|拉伸放松))$/);
  if (mobCmd) {
    const warm = /warm|热身/.test(mobCmd[0]);
    const base = state.active?.kind === 'flow' ? null : state.active ?? state.lastWorkout;
    const focus = base?.focus ?? 'full';
    const list = (warm ? warmupFor : cooldownFor)(focus, state.moves);
    const link = warm && state.active?.id && workoutUrl ? `\n👉 Then start today's workout: ${workoutUrl(state.active.id)}` : '';
    const what = focus === 'full' ? '' : ` for ${FOCUS_LABEL[focus].toLowerCase()}`;
    return out('mobility', `${warm ? `🔥 ${mobMinutes(list)}-min warm-up` : `🧊 ${mobMinutes(list)}-min cool-down`}${what}:\n` +
      list.map((x, i) => `${i + 1}. ${shortName(x.name)}: ${x.sec} sec${/\(each side\)/.test(x.name) ? ' each side' : ''}${infoFor(x.name) ? ` (${infoFor(x.name).cue})` : ''}`).join('\n') +
      (warm ? (link || '\nThen text your time and place for today\'s workout.') : '\nBreathe slowly. Want more? Text STRETCH for 15 min of yoga & stretching.'));
  }
  // "I weigh 140 now", "my weight is 62 kg": update her weight and target.
  const wSay = !state.onboarding && t.match(/^(?:i weigh|my weight is|i weighed in at|weighed in at|now i weigh|i'?m now|weight:?|(?:please )?(?:save|set|update|change|log|record) my weight (?:as|to|at)?|(?:please )?(?:save|set|update|change|log|record) weight (?:as|to|at)?)\s*(?:now\s*|about\s*|around\s*)?(\d{2,3}(?:\.\d)?)\s*(lbs?|pounds?|kgs?|kilos?)?(?: now| today| this morning)?[.!]*$/);
  if (wSay && (/weigh/.test(t) || wSay[2])) { // "weigh" is in "my weight" too
    const n = Number(wSay[1]);
    const prevKg = state.profile?.body?.weightKg;
    const isLb = wSay[2] ? /^(?:lb|pound)/.test(wSay[2]) : prevKg ? Math.abs(n * 0.4536 - prevKg) < Math.abs(n - prevKg) : n >= 90;
    const kg = Math.round((isLb ? n * 0.4536 : n) * 10) / 10;
    const shown = `${n} ${isLb ? 'lb' : 'kg'}`;
    if (kg < 30 || kg > 250) return out('weight_retry', 'Hmm, that number looks off. Try again with the unit, like "I weigh 140 lb" or "I weigh 63 kg".');
    if (!state.profile?.body?.heightCm) return out('weight_need', `Thanks! Noted: ${shown}. For a calorie target I also need your height and age, like 5'4", ${isLb ? n + ' lb' : n + ' kg'}, 30.`);
    const diff = prevKg ? Math.round((kg - prevKg) * (isLb ? 2.2046 : 1) * 10) / 10 : 0;
    state.profile.body = { ...state.profile.body, weightKg: kg };
    retarget(state);
    const change = diff < 0 ? ` That's ${Math.abs(diff)} ${isLb ? 'lb' : 'kg'} down, nice 🎉` : diff > 0 ? ' Weight goes up and down day to day, so look at the trend over weeks.' : '';
    return out('weight_saved', `Weight updated: ${shown} ✅${change}\n\n` + formatTargets(state.profile.targets, state.profile));
  }
  // "am I obese?", "BMI", "what's a good weight for me": BMI from her numbers, with a kind, honest note.
  const bmiReply = state.bmiAsk && parseBody(t, {}).heightCm && !fullBodyStats(t);
  delete state.bmiAsk;
  if (bmiReply || /^(?:bmi|my bmi|what'?s my bmi|calculate my bmi)\b(?=.*\d.*\d|[?!.]*$)|\bam i (?:obese|overweight|underweight|too (?:heavy|fat|skinny|thin))\b|\b(?:good|healthy|ideal|normal|right) weight (?:for me|for my height)\b|\bhow much should i weigh\b/.test(t)) {
    const said = parseBody(t, {});
    const h = said.heightCm ?? state.profile?.body?.heightCm, w = said.weightKg ?? state.profile?.body?.weightKg;
    if (!h) { state.bmiAsk = true; return out('bmi_ask', 'Send your height and weight, like 5\'4", 140 lb (or 163 cm, 63 kg), and I\'ll work it out. It stays private between us.'); }
    const lbs = !/\bkg|cm\b/.test(t) && !state.profile?.body?.metric;
    const lo = 18.5 * (h / 100) ** 2, hi = 24.9 * (h / 100) ** 2;
    const range = lbs ? `${Math.round(lo / 0.4536)} to ${Math.round(hi / 0.4536)} lb` : `${Math.round(lo)} to ${Math.round(hi)} kg`;
    if (!w) return out('bmi', `For your height, a healthy-weight range by BMI is about ${range} 💛 BMI is only a rough guide: it can't tell muscle from fat. How strong and energetic you feel matters too.`);
    const bmi = Math.round((w / (h / 100) ** 2) * 10) / 10;
    const band = bmi < 18.5 ? 'under the healthy range' : bmi < 25 ? 'in the healthy range' : bmi < 30 ? 'in the overweight range' : 'in the obese range';
    return out('bmi', `Your BMI is about ${bmi}, which is ${band} 💛 For your height, the healthy range is about ${range}.\nBMI is only a rough guide: it can't tell muscle from fat, and it isn't a judgment of you. Strength workouts and steady habits help at any size.${state.profile?.body ? '' : '\nWant a calorie target? Add your age, like 5\'4", 140 lb, 30.'}`);
  }
  // A running goal ("my goal is to run a 5k", "training for a half marathon"): feel healthier, plus honest running tips.
  const race = !state.onboarding && t.match(/\b(?:goal|want|wanna|trying|training for|train for|sign(?:ed)? up for|hope|plan|need)\b.*\b(5k|10k|half[- ]marathon|marathon|triathlon|fun run|race)\b/);
  if (race) {
    state.profile = { ...(state.profile ?? { skipped: true }), goal: 'health' };
    if (state.profile.body) retarget(state);
    return out('goal_set', `Love that goal 🏃‍♀️ I set your goal to feel healthier, which fits endurance.\nI don't build running plans yet, so here's a simple start: run or run-walk 3 days a week, add a few minutes each week, and keep one run easy enough to talk.\nMy strength workouts help runners too: text "20 min at home, legs" on 2 other days. Log runs like "ran 3 miles" and I'll track them.`);
  }
  // A goal in her own words ("I want to lose 10 pounds by Christmas", "goal build muscle"): set it, and give a safe pace.
  // Right after the first hello, a goal answer starts the setup questions instead (below).
  const goalSay = !state.onboarding && !asksWorkout && !(state.resumeSetup === 'goal' && !state.profile && !state.active) &&
    t.match(/^(?:tone up|get toned|lose fat|lose weight|build muscle|get stronger)[.!]*$|^(?:goal\b|my goal is|i want to|i'd like to|i wanna|i need to|i'm trying to|im trying to|trying to|help me|i want)\s*(?:to\s+)?(lose|drop|shed|slim|build|gain|put on|bulk|tone|get toned|get stronger|get fit|get healthier|be healthier|feel|have more energy|more energy)\b.*$|^我?(?:想|要)(?:减肥|减脂|瘦|增肌)/);
  if (goalSay && parseGoal(t) && !parseMovePrefs(t)?.strengthen?.length && !parseMovePrefs(t)?.more?.length) {
    const goal = parseGoal(t);
    state.profile = { ...(state.profile ?? { skipped: true }), goal };
    if (state.resumeSetup === 'goal') state.resumeSetup = 'experience';
    if (state.profile.body) retarget(state);
    const amt = t.match(/(\d+(?:\.\d+)?)\s*(lbs?|pounds?|kg|kgs|kilos?|公斤|斤)/);
    const kg = amt ? Number(amt[1]) * (/^(lb|pound)/.test(amt[2]) ? 0.4536 : amt[2] === '斤' ? 0.5 : 1) : null;
    const lb = kg ? Math.round(kg / 0.4536) : null;
    const pace = goal === 'fat_loss'
      ? (kg ? `\nA safe pace is about 1 to 2 lb (0.5 to 1 kg) a week, so ${/^(lb|pound)/.test(amt[2]) ? `${lb} lb` : `${amt[1]} ${amt[2] === '斤' ? '斤' : 'kg'}`} takes about ${Math.max(1, Math.ceil(lb / 2))} to ${Math.max(1, Math.ceil(lb))} weeks. Faster usually comes back, so I'll keep it steady.`
        : '\nA safe pace is about 1 to 2 lb (0.5 to 1 kg) a week.')
      : '';
    const target = state.profile.body ? '' : '\nText CALORIES for a daily calorie and protein target.';
    const both = goal === 'fat_loss' && /\b(?:build|gain|tone) (?:some )?muscle|\bget (?:strong|toned)\b/.test(t) ? '\nStrength workouts build muscle while you lose fat, so you get both 💪' : '';
    const gain = goal === 'muscle' && /\b(?:gain|put on|bulk)\b/.test(t) ? '\nTo gain, eat a little more than you burn, with protein at every meal. Text CALORIES and I\'ll set a target for gaining.' : '';
    return out('goal_set', `Got it: ${GOALS[goal].label.toLowerCase()} 🎯 Your workouts and meals now fit that goal.${pace}${both}${gain}${gain ? '' : target}\nWhen you're ready, text your time and place, like "30 min at home".`);
  }
  // EQUIPMENT: what she has at home, and a number to change it.
  if (/^(?:my |home )?(?:equipment|gear|kit)(?: at home)?$|^(?:我的)?器械$/.test(t)) {
    state.menu = 'equipment';
    return out('equipment', `🏠 At home you have: ${state.homeKit ? KIT_LABEL[state.homeKit] : 'no equipment'}.\nReply a number to change it:\n1️⃣ No equipment\n2️⃣ Dumbbells (or a kettlebell)\n3️⃣ Resistance bands\nOn a day without them, reply NO WEIGHTS.`);
  }
  if (/^(settings?|preferences?|my (settings|preferences|profile|choices)|change (my )?(settings|preferences))$/.test(t)) return out('settings', settingsMessage(state, tz));
  if (/^(goal|goals|my goal|change goal|profile)$/.test(t)) {
    state.onboarding = 'goal';
    return out('onboard_goal', "Let's update your goals. " + GOAL_Q);
  }

  // Calorie target: view it, hide numbers, delete them, or set them later.
  const body = handleBodyCommands(state, t);
  if (body) return out(body.intent, body.text);

  // Daily check-ins: times, time zone, on/off, or a summary / morning plan right now.
  const userTz = state.reminders?.tz ?? tz;
  const local = localTime(now, userTz);
  state.lastSeen = local.date;
  // The food-style question is open, but she asked for something else (a workout, STATS, "I have eggs"): answer that, and ask about food style another time.
  if (state.onboarding === 'style' && !/^\s*[\d\s,]+$/.test(t) && (
    (req.minutes != null && !bareNumber) || req.equipment || req.focus || FLOW_WORDS.test(t) ||
    /\b(workout|train|exercise|done|finished|ran|walked|swam|cycled)\b|练|跑了|做完|拉伸|瑜伽|热身|放松/.test(t) ||
    /^(swap|reset food|reset|hide|show|food style|level|privacy|streak|stretch|yoga)\b/.test(t) || /^(?:no|without|i'?m allergic to|allergic to|i don'?t eat|i'?m (?:vegan|vegetarian|pescatarian))\b/.test(t) ||
    /^(stats|dashboard|settings|help|undo|calories( today)?|cycle|moves|equipment|goals|reminders?( on| off)?|stop|hi|hello|delete my data|no workout reminder|no weights|warm ?up|cool ?down|grocery list|my pantry)\b/.test(t) ||
    /^(i (have|had|ate|got|just had)|my period|period|workout \d)\b|^(我有|吃了|早饭|早餐|午饭|午餐|晚饭|晚餐)/.test(t))) {
    state.onboarding = null; delete state.styleOnly; delete state.styleThenMeals;
  }
  // "what time is my reminder", "something with more protein", "i don't like eggs": not a cuisine. Answer that instead.
  if (state.onboarding === 'style' && !/^\s*[\d\s,]+$/.test(t) && !parseStyles(t) && (
    (/[?？]|^(?:what|when|how|why|where|can|could|is|are|do|does|should)\b/.test(t) && !/\b(?:eat|food|meals?|breakfast|lunch|dinner|snacks?|cook|recipes?|menu)\b|吃|饭|菜/.test(t)) ||
    (t.split(/\s+/).length > 2 && /\b(?:i|i'?m|don'?t|something|more|less|with|protein|carbs|healthy|want|need|please|my|can|you|like|hate)\b/.test(t)))) {
    state.onboarding = null; delete state.styleOnly; delete state.styleThenMeals;
  }
  // The height/weight question is open, but she wrote something with no numbers ("undo", a question): answer that instead.
  // Text CALORIES brings the question back. Chinese numbers like 一米六 still count as an answer.
  if (state.onboarding === 'body' && !/\d|[一二三四五六七八九十百]|^skip\b|^(no|nope|不|算了)/.test(t)) {
    state.onboarding = null; delete state.bodyOnly; delete state.bodyDraft;
  }
  // Height, weight and age sent outside setup: save them and give the daily targets, like CALORIES does.
  if (!state.onboarding && fullBodyStats(t)) { state.onboarding = 'body'; state.bodyOnly = true; }
  const inSetup = ['body', 'pace', 'diet', 'style', 'reminders'].includes(state.onboarding);
  // "I had a big mac and fries" in the middle of a setup question: log it, then ask the same question again.
  const stepQ = { goal: GOAL_Q, experience: EXPERIENCE_Q, days: DAYS_Q, body: BODY_Q, style: STYLE_Q, reminders: REMIND_Q, diet: DIET_Q,
    pace: state.profile?.goal ? paceQ(state.profile.goal) : null }[state.onboarding];
  if (stepQ && /\b(?:i (?:just )?(?:ate|had)|i'?ve (?:just )?(?:eaten|had)|for (?:breakfast|lunch|dinner)|ate (?:a|an|some|\d))\b|我(?:刚)?吃了/.test(t) && !/^\s*[1-6]\b/.test(t)) {
    const logged = handleFoodLog(state, t, { date: local.date });
    if (logged && /^eatlog/.test(logged.intent)) return out(logged.intent, logged.text, `Now back to my question:\n${stepQ}`);
  }
  if (!inSetup) {
    const daily = handleReminderCommands(state, t, { now, tz, mealId, mealUrl });
    if (daily) return out(daily.intent, daily.text);
    // Cycle: "period started Dec 3", "my cycle is 30 days", CYCLE, CYCLE OFF.
    const cyc = handleCycle(state, t, local.date);
    if (cyc) return out(cyc.intent, cyc.text);
    // Move preferences: "bad knees", "no jumping", "I love running", MOVES, CLEAR MOVES.
    const mp = parseMovePrefs(t);
    if (mp) {
      const setupQ = { goal: GOAL_Q, experience: EXPERIENCE_Q, days: DAYS_Q }[state.onboarding];
      const andSetup = (text) => setupQ ? `${text}\n\n${setupQ}` : text;
      if (mp.show) return out('moves', andSetup(`🏃 Your moves: ${describeMovePrefs(state.moves) || 'no preferences yet'}.\nSay "no lunges", "bad knees" or "I love squats" to change them, or CLEAR MOVES to start over.`));
      if (mp.clear) { delete state.moves; return out('moves', andSetup('Done. I forgot your move preferences, so workouts are back to the full mix.')); }
      if (mp.healed) {
        state.moves = mergeMovePrefs(state.moves, mp);
        const life = mp.healed.includes('pregnancy');
        const left = describeMovePrefs(state.moves);
        return out('moves', andSetup(life
          ? `Got it 👍 Workouts are back to the full mix. Ease back in, and stop if anything feels wrong.${left ? `\nStill saved: ${left}.` : ''}`
          : `Great news 🎉 Your ${mp.healed.map((k) => ({ knees: 'knee', shoulders: 'shoulder', hips: 'hip', ankles: 'ankle', legs: 'leg', glutes: 'glute', arms: 'arm' })[k] ?? areaWord(k)).join(' and ')} limits are off, so those moves can come back. Start light and stop if it hurts again.${left ? `\nStill saved: ${left}.` : ''}`));
      }
      state.moves = mergeMovePrefs(state.moves, mp);
      // Pregnancy and after a birth: safety first, with the doctor's OK.
      if (mp.avoid?.includes('pregnancy')) { delete state.active; return out('moves', andSetup(PREGNANT_TEXT)); }
      const since = t.match(/(\d+|a few|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(weeks?|months?|years?)/);
      const longAgo = since && (/year/.test(since[2]) || (/month/.test(since[2]) && !/^1$|^one$/.test(since[1])) || (/week/.test(since[2]) && Number(since[1]) >= 8));
      if (mp.avoid?.includes('postpartum')) {
        delete state.active;
        // "had my baby 6 months ago, my doctor cleared me": cleared in the same text.
        if (CLEARED.test(t)) { state.moves.cleared = true; return out('moves', andSetup("Congratulations on your baby 💕 Since your doctor cleared you, I'll start you gentle: no jumping, crunches or planks at first. Stop if you feel pain, heaviness or leaking.\nText your time and place, like \"15 min at home\". Text POSTPARTUM OFF when you feel fully back.")); }
        return out('moves', andSetup(babyText(longAgo)));
      }
      // "20 min at home, no jumping, bad knees": saved, then the workout is built with them (it shows "Fits you").
      // "weak core" names a body part but is not a workout request; "20 min, weak core" is.
      // "bad shoulder" or "bad back" names a body part too, but it is not a workout request.
      const bodyTalk = mp.strengthen?.length || mp.more?.length || (mp.avoid ?? []).some((k) => ['knees', 'wrists', 'back', 'shoulders', 'neck', 'hips', 'ankles'].includes(k));
      const alsoWorkout = !setupQ && (req.minutes != null || (req.focus && !bodyTalk && !mp.avoid?.length && !mp.like?.length));
      // "no floor work, I'm in an office": a place but no time yet. Confirm, then ask the time.
      const askTime = !setupQ && !state.active && req.equipment && req.minutes == null;
      if (!alsoWorkout) {
      const said = describeMovePrefs({ avoid: mp.avoid, like: mp.like, cardio: mp.cardio });
      const areas = (mp.strengthen ?? []).map(areaWord);
      const both = areas.length > 1 ? `${areas.slice(0, -1).join(', ')} and ${areas.at(-1)}` : areas[0];
      const protect = (mp.strengthen ?? []).filter((k) => (mp.avoid ?? []).includes(k)).map(areaWord); // only joints have moves taken out
      const moreAreas = (mp.more ?? []).map(areaWord);
      const joinAnd = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);
      const gentleText = areas.length ? `${protect.length ? `keeps hard moves off your ${protect.join(' and ')} and ` : ''}adds a gentle move to build your ${both} up. Go slow, and stop if it hurts. If it hurts often, check with a doctor or physical therapist.` : '';
      const moreText = moreAreas.length ? `adds an extra move for your ${joinAnd(moreAreas)}, so ${moreAreas.length > 1 || /s$/.test(moreAreas[0]) ? 'they get' : 'it gets'} stronger week by week. When you ask what to do next, I'll lean toward ${joinAnd(moreAreas.map((a) => ({ legs: 'leg', glutes: 'glute', arms: 'arm', core: 'core' })[a] ?? a))} days.` : '';
      const got = areas.length || moreAreas.length
        ? `Got it 💪 From now on, each workout ${[moreText, gentleText].filter(Boolean).join(' It also ')}`
        : `Got it 👍 ${said[0].toUpperCase()}${said.slice(1)} from now on. Text SETTINGS to see what I remember.${/can'?t do|cannot do|做不了|做不到/.test(t) && mp.avoid?.includes('push-ups') ? '\nWant to build up to them? Start with push-ups against a wall or a kitchen counter. Text "I love push-ups" when you want them back.' : ''}`;
      const a = state.active;
      if (a && !setupQ) {
        // She is looking at a workout right now: swap it at once so she sees the change.
        const workout = a.kind === 'flow' ? buildFlow({ minutes: a.minutes, prefs: state.moves })
          : buildWorkout({ minutes: a.minutes, equipment: a.equipment, focus: a.focus, level: a.level, seed: state.total, goal: a.goal, prefs: state.moves });
        if (workoutId) workout.id = workoutId;
        workout.restSec = a.kind === 'flow' ? 10 : (GOALS[workout.goal] ?? GOALS.health).restSec;
        state.active = workout;
        return out('plan', `${got}\n\nHere's your workout again with that change:\n\n` + formatWorkout(workout, false, workoutId && workoutUrl ? workoutUrl(workoutId) : null));
      }
      if (askTime) { state.pending = { equipment: req.equipment, focus: req.focus ?? null }; return out('moves', `${got}\nHow many minutes do you have? (10 to 90)`); }
      return out('moves', andSetup(got));
      }
    }
    // The answer to "How long did you run?": a number of minutes logs it.
    if (state.pendingMove) {
      // "20 min at home" is a new workout request, not the answer.
      const n = req.equipment || req.focus || /\b(at home|gym|workout)\b/.test(t) ? null : req.minutes ?? (bareNumber ? Number(wordsToDigits(t).trim()) : null);
      const pm = state.pendingMove; delete state.pendingMove;
      if (n >= 1 && n <= 600) return out('move_log', logMove(state, { ...pm, minutes: n }, { now, tz, date: local.date }));
    }
    // "今天练了30分钟腿", "跑了20分钟": what she did, in Chinese.
    const zh = t.match(/(练|做|跑|走|游|骑|健身)了\s*(\d{1,3})\s*分钟/);
    if (zh && !state.pendingMove) {
      const verb = { 跑: 'ran', 走: 'walked', 游: 'swam', 骑: 'biked' }[zh[1]] ?? 'did';
      const m = parseMove(`${verb} ${zh[2]} min${verb === 'did' ? ' strength' : ''}${/昨天|昨晚/.test(t) ? ' yesterday' : ''}`);
      if (m) return out('move_log', logMove(state, m, { now, tz, date: local.date }));
    }
    // "ran 20 min yesterday and 30 today": each one in the log.
    const several = !(state.active && /\b(done|finished|completed?)\b/.test(t)) ? splitMoves(t) : null;
    if (several) return out('move_log', several.map((m) => logMove(state, m, { now, tz, date: local.date }).split('\n')[0]).join('\n') + `\n🔥 Streak: ${state.streak} day${state.streak === 1 ? '' : 's'} · Workouts: ${state.total}\nText DASHBOARD to see your week.`);
    // "ran 30 min", "did yoga for 45 minutes, 200 cal": a workout she did on her own.
    const move = parseMove(t);
    if (move && move.minutes == null && !(state.active && /\b(done|finished|completed?)\b/.test(t))) {
      state.pendingMove = { type: move.type, met: move.met, kcal: null, steps: null, ...(move.when ? { when: move.when } : {}) };
      const verb = { Run: 'run', Walk: 'walk', Hike: 'hike', Swim: 'swim', Cycling: 'ride' }[move.type];
      return out('ask_move_minutes', `Nice! 💪 How long did you ${verb ?? 'go'}? Reply with minutes, like "30".`);
    }
    if (move && !(state.active && /\b(done|finished|completed?)\b/.test(t))) {
      // "ran 3 miles and had a smoothie after": the food goes in the log too.
      const food = t.match(/\b(?:i )?(?:had|ate|drank)\s+(.+?)(?=\s+(?:and\s+then|and|then)\s+(?:i\s+)?(?:went|ran|walked|did|biked|swam|hiked|played|worked|danced)\b|[.!]|$)/);
      const foodText = food && food[1].replace(/\b(?:after(?:wards?)?|before|after that|later)\s*$/, '').trim();
      const moveText = logMove(state, move, { now, tz, date: local.date });
      const ate = foodText && foodText.split(/\s+/).length <= 10 ? handleFoodLog(state, `i had ${foodText}`, { date: local.date }) : null;
      if (ate?.intent === 'eatlog') return out('move_log+eatlog', moveText, ate.text);
      return out('move_log', foodText ? `${moveText}\nTo log the food too, text it on its own, like "I had ${foodText}".` : moveText);
    }
    // Private progress page link.
    if (/^(dashboard|my dashboard|my progress|progress page|progress link|new link|my link)$/.test(t) || /^(?:can you |please )?(?:show|send|give) me my (?:week|month|progress|dashboard|stats page)(?: please)?[.!?]*$/.test(t)) {
      const fresh = t === 'new link';
      if (!state.dashToken || fresh) {
        if (!dashId) return out('dashboard_off', 'Your progress page is not available right now. Try again later.');
        if (fresh && state.dashToken) state.oldDashToken = state.dashToken;
        state.dashToken = dashId;
      }
      const url = dashUrl ? dashUrl(state.dashToken) : null;
      return out(fresh ? 'dashboard_new' : 'dashboard',
        (fresh ? '🔒 New private link. The old one no longer works.\n' : '📊 Your progress: today, this week and this month.\n') +
        (url ?? '') + '\nOnly people with this link can see it. Text NEW LINK anytime to change it.');
    }
    // "how many calories did I burn?": what today's workouts and logged moves burned.
    if (BURN_Q.test(t)) {
      const ws = state.days?.[local.date]?.workouts ?? [];
      const hide = state.profile?.hideNumbers;
      if (!ws.length) return out('burned', 'Nothing logged yet today. Finish a workout and text DONE, or tell me what you did, like "walked 30 min".');
      const kcal = ws.reduce((a, w) => a + (w.kcal ?? 0), 0);
      return out('burned', `🔥 Today: ${ws.map((w) => `${w.type} ${w.minutes} min`).join(', ')}${hide ? '' : `\nAbout ${fmtN(kcal)} cal burned. It's an estimate${state.profile?.body?.weightKg ? '' : ', and it gets closer if you text your height, weight and age'}.`}`);
    }
    // UNDO right after a workout she logged herself ("ran 30 min"): take that one back.
    if (/^(?:undo|undo that|undo it|oops|wrong|delete last|remove last|撤销|删掉)\b/.test(t) && state.lastEntry?.kind === 'move') {
      const e = state.lastEntry; delete state.lastEntry;
      state.days?.[e.date]?.workouts?.pop();
      Object.assign(state, { streak: e.snap.streak, lastDate: e.snap.lastDate, history: e.snap.history, total: e.snap.total });
      return out('move_undo', `Removed: ${e.name} ✅`);
    }
    const logged = handleFoodLog(state, t, { date: local.date });
    if (logged) return out(logged.intent, logged.text);
  }

  // Food style: "FOOD STYLE", "I like Chinese food", "more Indian food please".
  if (!inSetup) {
    if (/^(food style|food styles|cuisine|cuisines|food types?|change (my )?food( style)?|what food)$/.test(t)) {
      state.onboarding = 'style'; state.styleOnly = true;
      return out('onboard_style', STYLE_Q);
    }
    const likes = t.match(/^(?:i (?:like|love|prefer|want)|more|i'?m into|only)\s+(.+?)\s*(?:food|dishes|meals|recipes|cuisine)?(?: please)?$/)
      ?? t.match(/\b(?:more|i (?:like|love|prefer|want))\s+([a-z]+(?: and [a-z]+)?)\s+(?:food|dishes|meals|recipes|cuisine)\b/);
    const styles = likes && /food|dish|meal|recipe|cuisine|more|prefer/.test(t) ? parseStyles(likes[1]) : null;
    if (styles?.length) {
      const f = (state.food ??= { avoid: {}, shift: 0 });
      f.styles = /^more\b/.test(t) ? [...new Set([...(f.styles ?? []), ...styles])] : styles;
      f.plan = null;
      return out('food_style', `Got it: ${describeStyles(f.styles)} 😋 Your meals will lean that way. Text MEALS to see them, or FOOD STYLE to change.`);
    }
  }

  // While answering the body or food questions, those answers are not food requests.
  // Right after the first hello she may answer with her goal anyway ("I want to lose weight"): take it and carry on with setup.
  if (!state.onboarding && state.resumeSetup === 'goal' && !state.profile && !state.active && !asksWorkout && parseGoal(t)) {
    state.onboarding = 'goal'; delete state.resumeSetup;
  }
  const food = ['diet', 'pace', 'style', 'reminders'].includes(state.onboarding) || (state.onboarding === 'body' && /\d/.test(t)) ? null : handleFood(state, t, now, { mealId, mealUrl, listUrl, askStyle: true, tz });
  if (food) return out(food.intent, food.text);

  // Onboarding: 3 quick questions. A real workout request jumps straight to the workout.
  if (state.onboarding) {
    // "I train sometimes" is an answer, not a request: only time, equipment or a body part counts.
    const workoutRequest = (req.minutes != null && !bareNumber) || req.equipment || req.focus || /\b(done|finished)\b/.test(t);
    if (/^skip\b/.test(t) && state.onboarding === 'body' && state.bodyOnly) {
      state.onboarding = null; delete state.bodyOnly; delete state.bodyDraft;
      return out('onboard_skipped', 'No problem, no numbers 👍 ' + ASK_WORKOUT);
    }
    if (/^skip\b/.test(t) && state.onboarding === 'body') {
      delete state.bodyDraft;
      state.onboarding = 'diet';
      return out('onboard_diet', 'No problem, no numbers 👍\n\n' + DIET_Q);
    }
    if (/^skip\b/.test(t) && state.onboarding === 'diet' && state.dietOnly) {
      state.onboarding = null; delete state.dietOnly;
      return out('diet', 'No changes 👍');
    }
    if (/^skip\b/.test(t) && state.onboarding === 'diet') {
      state.onboarding = 'reminders';
      return out('onboard_reminders', REMIND_Q);
    }
    if (state.onboarding === 'style') {
      // A question instead of an answer ("明天早餐吃什么好?"): don't ask again, just mix everything and show the meals.
      // "dinner", "meals", "grocery list": she wants food now, not a cuisine named Dinner. Mix everything and show it.
      const wantsFood = /^(meals?|menu|breakfast|lunch|dinner|snacks?|food|grocery|groceries|shopping( list)?|recipes?|other|more)( (today|tomorrow|list|please))?[.!]?$/.test(t);
      let styles = /^skip\b/.test(t) || wantsFood || /[?？]|什么|\bwhat\b/.test(t) ? [] : parseStyles(t);
      const f = (state.food ??= { avoid: {}, shift: 0 });
      let got;
      if (!styles) {
        // Their own answer, like "French" or "Ethiopian": no recipes for it yet, so say so and mix everything.
        const other = parseOtherStyle(t);
        if (!other || /^\s*7\s*$/.test(t)) return out('onboard_retry', 'Type the food you like, like "Thai", "Korean" or "French".');
        f.styleWish = other; styles = [];
        const Name = other.replace(/\b[a-z]/g, (c) => c.toUpperCase());
        got = `${Name}, nice 😋 I don't have ${Name} recipes yet, so I'll mix a bit of everything for now. I've noted it so it can be added. Want to cook something specific? Tell me what you have, like "I have chicken, rice and spinach".`;
      } else {
        delete f.styleWish;
        got = styles.length ? `Got it: ${describeStyles(styles)} 😋 I'll mostly pick those, with a few others for variety.` : 'Got it: a bit of everything 😋';
      }
      f.styles = styles; f.plan = null;
      if (state.styleOnly) {
        state.onboarding = null; delete state.styleOnly;
        if (state.styleThenMeals) {
          const which = state.styleThenMeals === 'tomorrow' || /明天|\btomorrow\b/.test(t) ? 'meals tomorrow' : 'meals';
          delete state.styleThenMeals;
          const meals = (wantsFood && !/^(other|more)/.test(t) && handleFood(state, t, now, { mealId, mealUrl, tz })) || handleFood(state, which, now, { mealId, mealUrl, tz });
          return out('meals', got + '\n\n' + meals.text);
        }
        return out('food_style', got + '\nText MEALS to see your new menu.');
      }
      state.onboarding = 'reminders';
      return out('onboard_reminders', got + '\n\n' + REMIND_Q);
    }
    if (state.onboarding === 'reminders') {
      const r = reminderState(state);
      if (/^\s*1\s*$|^(yes|yeah|yep|sure|ok|okay|please|y)\b/.test(t)) r.on = true;
      else if (/^\s*2\s*$|^(no|nope|nah|skip|n)\b/.test(t)) r.on = false;
      else return out('onboard_retry', 'Please reply 1 (yes) or 2 (no).\n' + REMIND_Q);
      state.onboarding = null;
      const zone = ZONE_NAMES[r.tz ?? tz] ?? (r.tz ?? tz);
      if (state.remindersOnly) {
        delete state.remindersOnly;
        return out('reminders', r.on
          ? `✅ Check-ins on: ☀️ ${fmtClock(r.morning ?? 480)} and 🌙 ${fmtClock(r.evening ?? 1260)} (${zone}).\nChange the times with MORNING 7:30, SUMMARY 10pm or TIME ZONE New York.`
          : 'Okay, no check-ins. Text REMINDERS ON anytime.');
      }
      const note = r.on ? `\n\n☀️ ${fmtClock(r.morning)} and 🌙 ${fmtClock(r.evening)} (${zone}). Text TIME ZONE New York (or your city) if you're somewhere else.` : '';
      return out('onboard_done', onboardSummary(state) + note);
    }
    if (state.onboarding === 'body' && !workoutRequest) {
      const b = { ...(state.bodyDraft ?? {}), ...Object.fromEntries(Object.entries(parseBody(t, state.bodyDraft ?? {})).filter(([, v]) => v != null)) };
      if (!Object.keys(b).length) return out('body_retry', 'Please send your height, weight and age, like: 165 cm, 60 kg, 25. Or reply SKIP.');
      const missing = describeMissing(b);
      if (missing) {
        state.bodyDraft = b;
        return out('body_partial', `Thanks! I still need your ${missing}. Or reply SKIP.`);
      }
      delete state.bodyDraft;
      saveBody(state, b);
      if (wantsPace(state) && !state.profile.customKcal) {
        state.onboarding = 'pace';
        return out('onboard_pace', 'Thanks! 🙌\n\n' + paceQ(state.profile.goal));
      }
      if (state.bodyOnly) {
        state.onboarding = null; delete state.bodyOnly;
        return out('body_saved', formatTargets(state.profile.targets, state.profile) + '\n\nText MEALS for meal ideas that fit.');
      }
      state.onboarding = 'diet';
      return out('body_saved', formatTargets(state.profile.targets, state.profile) + '\n\n' + DIET_Q);
    }
    if (state.onboarding === 'pace') {
      const skip = /^skip\b/.test(t);
      const res = skip ? null : applyPace(state, t);
      if (res?.retry) return out('onboard_pace_retry', 'Please reply 1, 2 or 3.\n' + paceQ(state.profile.goal));
      if (skip) { state.profile.pace ??= 'steady'; retarget(state); }
      const text = res?.text ?? formatTargets(state.profile.targets, state.profile);
      if (state.bodyOnly) {
        state.onboarding = null; delete state.bodyOnly;
        return out('body_saved', text + '\n\nText MEALS for meal ideas that fit.');
      }
      state.onboarding = 'diet';
      return out('body_saved', text + '\n\n' + DIET_Q);
    }
    if (state.onboarding === 'diet' && !workoutRequest) {
      const f = (state.food ??= { avoid: {}, shift: 0 });
      const d = parseDiet(t);
      const pick = { 2: 'vegetarian', 3: 'vegan', 4: 'pescatarian' }[t.trim()];
      if (d) f.avoid = { diet: d.diet, items: d.items, other: d.other };
      else if (pick) f.avoid = { diet: pick, items: [] };
      else if (!/^\s*1\s*$|^(no|none|nope|nothing|n\/a|everything|i eat everything|all good|no restrictions?)\b/.test(t)) {
        return out('onboard_retry', 'Please reply 1, 2, 3 or 4, or tell me an allergy like "no peanuts".\n' + DIET_Q);
      }
      f.plan = null;
      if (state.dietOnly) {
        state.onboarding = null; delete state.dietOnly;
        return out('diet', `Saved ✅ Food needs: ${describeAvoid(f.avoid) || 'none'}. Your meals will follow this.`);
      }
      state.onboarding = 'reminders';
      return out('onboard_reminders', `Got it ✅\n\n` + REMIND_Q);
    }
    if (/^skip\b/.test(t)) {
      state.onboarding = null;
      state.profile ??= { skipped: true };
      return out('onboard_skipped', 'No problem. Text GOALS anytime to set them.\n' + ASK_WORKOUT);
    }
    // "Sample workout": see one now, then carry on with the setup question.
    const SETUP_Q = { goal: GOAL_Q, experience: EXPERIENCE_Q, days: DAYS_Q };
    if (/\bsample\b/.test(t) && SETUP_Q[state.onboarding] && !workoutRequest) {
      const workout = buildWorkout({ minutes: 20, equipment: 'bodyweight', focus: 'full', level: state.level, seed: state.total, goal: state.profile?.goal ?? null, prefs: state.moves });
      if (workoutId) workout.id = workoutId;
      workout.restSec = (GOALS[workout.goal] ?? GOALS.health).restSec;
      state.active = workout;
      return out('plan', formatWorkout(workout, true, workoutId && workoutUrl ? workoutUrl(workoutId) : null) +
        '\n\nThat\'s a taste 💪 Reply DONE when you finish. To make the next ones fit you:\n' + SETUP_Q[state.onboarding]);
    }
    // Asking for a stretch during setup: give it now, and ask the setup question again after her next DONE.
    if (FLOW_WORDS.test(t) && !/\b(?:did|done|finished|went to)\b/.test(t) && SETUP_Q[state.onboarding]) {
      state.resumeSetup = state.onboarding;
      state.onboarding = null;
    } else if (workoutRequest && /\b(done|finished)\b/.test(t) && state.active && SETUP_Q[state.onboarding]) {
      state.resumeSetup = state.onboarding; // log the sample, then go back to the setup question
      state.onboarding = null;
    } else if (workoutRequest) {
      state.onboarding = null;
      state.profile ??= { skipped: true };
    } else if (SETUP_Q[state.onboarding] && /^(?:it was |that was |it'?s |was )?(?:ok|okay|fine|good|great|perfect|just right|alright|not bad|nice|fun)(?: thanks?| thank you)?[.!]*$/.test(t)) {
      return out('adjust', `Glad to hear it 💪 Same level next time.\n\nNow back to my question:\n${SETUP_Q[state.onboarding]}`);
    } else if (SETUP_Q[state.onboarding] && /^(?:(?:it was |that was |way )?(?:too easy|too hard)|太难了?|太简单了?|太轻松了?)[.!！]*$/.test(t)) {
      // "too easy" right after the first workout, mid-setup: change the level, then the same question again.
      const before = state.level, dir = feedbackOf(t);
      state.levelTuned = true;
      state.level = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, state.level + dir));
      return out('adjust', `Got it. ${levelChangeText(state, before, state.level, dir)}\n\nNow back to my question:\n${SETUP_Q[state.onboarding]}`);
    } else if (SETUP_Q[state.onboarding] && STATS_ASK.test(t)) {
      // "how am I doing" mid-setup: answer it, then the same question again.
      return out('stats', `${statsText(state, dateKey(now, tz))}\n\nNow back to my question:\n${SETUP_Q[state.onboarding]}`);
    } else if (state.onboarding === 'goal') {
      const goal = parseGoal(t);
      if (!goal) return out('onboard_retry', 'Please reply 1, 2, 3 or 4.\n' + GOAL_Q);
      if (state.profile?.goal !== goal && state.profile) { delete state.profile.pace; delete state.profile.goalKg; }
      state.profile = { ...state.profile, goal, skipped: false };
      state.onboarding = 'experience';
      return out('onboard_experience', `Got it: ${GOALS[goal].label.toLowerCase()} 🎯\n` + EXPERIENCE_Q + (state.total ? '' : '\n(Want to see a workout first? Reply SAMPLE.)'));
    } else if (state.onboarding === 'experience') {
      const experience = parseExperience(t);
      if (!experience) return out('onboard_retry', 'Please reply 1, 2 or 3.\n' + EXPERIENCE_Q);
      state.profile.experience = experience;
      // Her experience sets the level, unless she has already told me "too easy" or "too hard".
      if (!state.levelTuned) state.level = EXPERIENCE[experience].level;
      state.onboarding = 'days';
      return out('onboard_days', DAYS_Q);
    } else if (state.onboarding === 'days') {
      // "一周三次" / "每周3天": drop the "a week" part, then read Chinese numbers.
      const zhDigits = t.replace(/[每一]?(周|星期|礼拜)/g, ' ').replace(/[一二两三四五六七]/g, (c) => ZH_NUM[c]);
      // Height, weight and age here ("5'4 135 30") are not a number of days: ask again.
      if ((t.match(/\d+/g) ?? []).length > 1 || /\d\s*(?:'|cm|kg|lbs?|ft|feet|pounds)/.test(t)) return out('onboard_retry', `First, how many days a week? Reply one number from 2 to 6. I'll ask for height and weight next.`);
      const n = Number(wordsToDigits(zhDigits).match(/\d+/)?.[0]);
      if (!(n >= 1 && n <= 7)) return out('onboard_retry', DAYS_Q);
      state.profile.days = n;
      retarget(state); // a new goal or number of days changes the calorie target
      state.onboarding = 'body';
      return out('onboard_body', BODY_Q);
    }
  }

  // "so sore from yesterday": normal after a workout. Suggest moving gently, not a hard session.
  if (SORE.test(t) && !parseMovePrefs(t) && req.minutes == null && !req.equipment && !/stretch|yoga|拉伸|伸展|瑜伽/.test(t) && !/\b(done|finished|did it|completed?)\b/.test(t)) {
    return out('sore', 'Sore muscles are normal 1 to 2 days after a workout 💪 Today, move gently: text STRETCH for a 15-min stretch, or take an easy walk.\nIf it is a sharp pain, a joint, or it lasts more than a few days, rest and check with a doctor.');
  }

  const today = dateKey(now, tz);
  if (/\b(done|finished|did it|completed?)\b/.test(t)) {
    if (!state.active) {
      if (state.lastDate === today) return out('log_duplicate', `Already logged today 💪 Streak: ${plural(state.streak, 'day')}.`);
      // "I worked out", "did a youtube workout": her own workout. Log it (ask how long if she didn't say).
      const own = parseMove(t.replace(/\b(?:youtube|online|home|peloton app|app|class(?:es)?|my own)\b/g, ' ').replace(/\bworkout\b/, 'strength'));
      if (own) { if (own.minutes == null) { state.pendingMove = { type: own.type, met: own.met, kcal: null, steps: null }; return out('ask_move_minutes', 'Nice! 💪 How long did you go? Reply with minutes, like "30".'); } return out('move_log', logMove(state, own, { now, tz })); }
      return out('log_without_workout', "Nothing to log yet. Text your time and equipment and I'll send today's workout first.");
    }
    const yesterday = dateKey(new Date(now.getTime() - 86400000), tz);
    if (state.lastDate !== today) state.streak = state.lastDate === yesterday ? state.streak + 1 : 1;
    state.lastDate = today;
    state.total += 1;
    const w = state.active;
    const flow = w.kind === 'flow';
    recordWorkout(state, localTime(now, state.reminders?.tz ?? tz).date, {
      type: flow ? 'Yoga & stretch' : `Strength: ${FOCUS_LABEL[w.focus] ?? 'full body'}`, minutes: w.minutes,
      kcal: estimateKcal({ met: flow ? 2.5 : 5, minutes: w.minutes }, state.profile?.body?.weightKg), source: 'coach',
    });
    state.active = null;
    state.history = [...(state.history ?? []), today].slice(-60);
    const resumeFlow = state.resumeSetup;
    if (flow) {
      // A stretch day counts for the streak but does not change the strength level.
      if (resumeFlow) { state.onboarding = resumeFlow; delete state.resumeSetup; }
      return out('log', `✅ Logged! Streak: ${plural(state.streak, 'day')} 🔥 · Workouts: ${state.total}${weekLine(state, today)}\n🧘 Nice stretch. Your strength level stays at ${state.level}/5.` +
        (resumeFlow ? `\n\nNow a few quick questions so the next ones fit you (text SKIP anytime):\n${{ goal: GOAL_Q, experience: EXPERIENCE_Q, days: DAYS_Q }[resumeFlow]}` : ''));
    }
    const fb = feedbackOf(t);
    if (fb) state.levelTuned = true;
    const before = state.level;
    state.level = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, state.level + fb));
    state.lastWorkout = { minutes: w.minutes, equipment: w.equipment, focus: w.focus };
    const next = levelChangeText(state, before, state.level, fb) ?? 'Same level next time. Tell me "too easy" or "too hard" anytime.';
    const resume = state.resumeSetup;
    if (resume) { state.onboarding = resume; delete state.resumeSetup; }
    const SETUP_AGAIN = { goal: GOAL_Q, experience: EXPERIENCE_Q, days: DAYS_Q };
    return out('log', `✅ Logged! Streak: ${plural(state.streak, 'day')} 🔥 · Workouts: ${state.total}${weekLine(state, today)}\n${next}` +
      (resume ? `\n\nNow a few quick questions so the next ones fit you (text SKIP anytime):\n${SETUP_AGAIN[resume]}` : ''));
  }

  // "I want to sleep", "maybe jog tomorrow", "not now", "晚安": no workout now. Don't push; offer a nudge for later.
  const later = laterPlan(t);
  if (later) {
    state.active = null; delete state.pending;
    const hasNudge = state.reminders?.on && state.reminders?.workout != null ? fmtClock(state.reminders.workout) : null;
    const nudge = hasNudge ? `I'll nudge you at ${hasNudge} like usual.` : `Want a nudge? Text "workout 7am" (or any time) and I'll remind you each day.`;
    const zh = /[一-鿿]/.test(t);
    if (zh) return out('later', `好的，${later.sleep ? '好好睡一觉 🌙 ' : ''}${later.move ? `明天${later.move === 'run' ? '跑步' : '动一动'}很好。` : '休息也是训练的一部分。'}${hasNudge ? `我会照常在 ${hasNudge} 提醒你。` : '想要提醒的话，发 "workout 7am"（任何时间都行），我每天提醒你。'}${later.sleep ? '' : '身体有点僵的话，发 "拉伸" 做15分钟轻松拉伸。'}`);
    const moveLine = later.move ? ` ${later.move === 'run' ? 'A jog' : 'Moving'} tomorrow sounds great. When you're ready, text how long you have, like "30 min run".` : ' Rest is part of training.';
    return out('later', `${later.sleep ? 'Sleep well 🌙' : 'No problem.'}${moveLine}\n${nudge}${later.sleep ? '' : '\nFeeling stiff? Text STRETCH for an easy 15 min.'}`);
  }

  if (/\b(skip|skipped|skipping|not today|can'?t today)\b/.test(t)) {
    state.active = null;
    return out('skip', 'No problem. Rest is part of training. Text me when you want your next workout, or STRETCH for an easy 15 min.');
  }

  if (STATS_ASK.test(t)) return out('stats', statsText(state, today));

  // "it was perfect" right after DONE: keep the level.
  if (state.lastDate === today && /^(?:it was |that was |felt )?(?:perfect|just right|good|great|fine|ok|okay|nice|amazing)(?: thanks?| thank you)?[.!]*$/.test(t)) return out('adjust', `Love that 👌 Same level next time (${state.level}/5). Tell me "too easy" or "too hard" anytime.`);
  if (/^(?:(?:i'?m|i am|im) (?:a beginner|new|new to this|advanced|experienced|pretty fit|out of shape)[,.!]? *)?(?:(?:it was |that was |this is |it'?s |way |make it |make them |make my workouts? )?(?:too easy|too hard|easier|harder)(?: please)?|太难了?|太简单了?|太累了|简单点|难一点|太轻松了?)[.!！]*$/.test(t)) {
    const before = state.level, dir = feedbackOf(t);
    state.levelTuned = true;
    state.level = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, state.level + dir));
    return out('adjust', `Got it. ${levelChangeText(state, before, state.level, dir)}${state.level !== before ? '\nSay "too hard" or "too easy" anytime to change it.' : ''}`);
  }

  // "20 min yoga", "stretch", "拉伸": a yoga & stretch session. 15 minutes if she gives no time.
  if (FLOW_WORDS.test(t) && !/\b(?:did|done|finished|went to)\b/.test(t)) {
    if (req.minutes != null && req.minutes < 10) return out('too_short', 'Even 10 minutes of stretching helps! Can you do 10? Reply like "10 min stretch".');
    const workout = buildFlow({ minutes: req.minutes ?? 15, prefs: state.moves });
    state.pending = null;
    if (workoutId) workout.id = workoutId;
    workout.restSec = 10;
    state.active = workout;
    const note = req.minutes == null ? 'Here is a 15 min stretch. Say "30 min yoga" for a longer one.\n\n' : req.minutes > 60 ? 'I capped it at 60 minutes.\n' : '';
    return out('plan', note + formatFlow(workout, workoutId && workoutUrl ? workoutUrl(workoutId) : null));
  }

  // Right after a workout, "legs" or "abs" changes the focus and keeps her time and place.
  const refocus = !state.pending && req.minutes == null && req.focus && act && act.kind !== 'flow' && t.split(/\s+/).length <= 5;
  if (asksWorkout || state.pending || refocus) {
    const minutes = req.minutes ?? (refocus ? act.minutes : null);
    if (refocus && req.equipment == null) state.pending = { equipment: act.equipment, ...(act.homeKit ? { homeKit: true } : {}) };
    const where = parsePlace(t);
    let equipment = req.equipment ?? state.pending?.equipment ?? null;
    let homeKit = Boolean(state.pending?.homeKit);
    // She named dumbbells or bands (not on a trip): that is what she has at home from now on.
    if ((req.equipment === 'dumbbells' || req.equipment === 'bands') && where.place !== 'away') state.homeKit = req.equipment;
    // At home, or no place said: use her home kit. "No weights", a hotel or a park: bodyweight, this time only.
    if (state.homeKit && !where.noKit && where.place !== 'away' && !state.pending?.equipment &&
        (req.equipment == null || (req.equipment === 'bodyweight' && where.place === 'home'))) {
      equipment = state.homeKit; homeKit = true;
    }
    const focus = req.focus ?? state.pending?.focus ?? null;
    if (minutes == null) {
      if (!asksWorkout) return out('unknown', HELP);
      // "is lifting safe", "can exercise help": a question for the coach, not a request.
      if (!req.equipment && !req.focus && /^(?:can|could|does|do|is|are|will|would|should|why|how does|how do)\b/.test(t) && !/\b(?:give|send|make) me\b|\bworkout for me\b/.test(t)) return out('unknown', HELP);
      state.pending = { equipment, focus, ...(homeKit ? { homeKit } : {}) };
      return out('ask_minutes', 'How many minutes do you have? (10 to 90)');
    }
    if (minutes < 10) {
      state.pending = { equipment, focus, ...(homeKit ? { homeKit } : {}) };
      return out('too_short', 'Even 10 minutes counts! Can you do 10? Reply with your minutes (10 to 90).');
    }
    const capped = Math.min(minutes, 90);
    const phase = cyclePhase(state.cycle, localTime(now, state.reminders?.tz ?? tz).date);
    const workout = buildWorkout({
      minutes: capped,
      equipment: equipment ?? 'bodyweight',
      focus: focus ?? 'full',
      level: phase?.level ? Math.max(MIN_LEVEL, state.level + phase.level) : state.level,
      seed: state.total,
      goal: state.profile?.goal ?? null,
      prefs: state.moves,
    });
    state.pending = null;
    if (homeKit) workout.homeKit = true;
    if (workoutId) workout.id = workoutId;
    workout.restSec = (GOALS[workout.goal] ?? GOALS.health).restSec;
    state.active = workout;
    state.lastWorkout = { minutes: workout.minutes, equipment: workout.equipment, focus: workout.focus };
    const note = (nextUp ? 'Here is a good next workout for you:\n' : '') + (minutes > 90 ? 'I capped it at 90 minutes.\n' : '');
    const cycleTip = phase ? `\n\n${phaseLine(phase)}: ${phase.train}${phase.level ? ' I made this one a little lighter.' : ''}` : '';
    // The first two workouts teach her she can say what she does not like.
    let hint = '';
    if (!hasMovePrefs(state.moves) && (state.moveHints ?? 0) < 2) { state.moveHints = (state.moveHints ?? 0) + 1; hint = `\n\n${MOVE_HINT}`; }
    return out(phase ? 'plan_cycle' : 'plan', note + formatWorkout(workout, equipment == null, workoutId && workoutUrl ? workoutUrl(workoutId) : null) + cycleTip + hint);
  }

  return out('unknown', HELP);
}

// Messages that mean "not now": sleep, tired, later, tomorrow. Returns null for real requests like "30 min run".
const LATER_RE = /\b(sleep|sleepy|go(?:ing)? to (?:bed|sleep)|bed ?time|good ?night|gn|tired|exhausted|not now|later|tomorrow|tmr|tmrw|maybe tomorrow|another time|busy)\b|睡觉|睡了|要睡|晚安|累了|好累|明天|以后|不想动|没空/;
export function laterPlan(t) {
  if (/\b(?:i'?m|i am|we'?re) (?:going|doing|planning)\b.*\b(?:hik\w*|run\w*|race|marathon|5k|10k|ski\w*|climb\w*|swim\w*|bik\w*|trip|game|match|class)\b/.test(t)) return null; // "I'm going hiking tomorrow": the coach answers
  if (!LATER_RE.test(t) || /\d+\s*(min|minute|分钟)/.test(t) || t.split(/\s+/).length > 16) return null;
  if (/\b(remind|reminder|workout \d|morning \d|summary \d|meals?|grocery|ate|had|eat)\b/.test(t)) return null;
  const sleep = /\b(sleep|sleepy|bed|good ?night|gn)\b|睡|晚安/.test(t);
  const run = /\b(jog|jogging|run|running)\b|跑步|慢跑/.test(t);
  const move = run ? 'run' : /\b(workout|work out|train|gym|walk|yoga|exercise|lift)\b|运动|锻炼|健身/.test(t) ? 'move' : null;
  return { sleep, move };
}
