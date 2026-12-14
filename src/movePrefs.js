// Move preferences she tells the coach in plain words: "bad knees", "no jumping", "I love squats".
// Stored as state.moves = { avoid: [...keys], like: [...keys], cardio: true|false|undefined }.
// Pure functions: no I/O. buildWorkout uses avoids()/likes() to pick moves.

// Body parts to go easy on, and which moves load them.
const BODY = {
  knees: { said: /\b(bad|sore|weak|hurt(?:ing)?|injured|painful|dodgy|bum|old) knees?\b|\bknees? (?:pain|hurts?|injury|injuries|issues?|problems?)\b|\bmy knees? (?:hurt|are bad|is bad|ache)/, moves: /squat|lunge|step-up|wall sit|jumping jacks|high knees|leg press/i, label: 'easy on your knees' },
  wrists: { said: /\b(bad|sore|weak|hurt(?:ing)?|injured|painful) wrists?\b|\bwrists? (?:pain|hurts?|injury|issues?|problems?)\b|\bmy wrists? (?:hurt|are bad|is bad|ache)/, moves: /push-up|plank|mountain climbers|dips/i, label: 'easy on your wrists' },
  back: { said: /\b(bad|sore|weak|hurt(?:ing)?|injured|painful) (?:lower )?back\b|\b(?:lower )?back (?:pain|hurts?|injury|issues?|problems?)\b|\bmy (?:lower )?back (?:hurts|is bad|aches)/, moves: /superman|romanian|deadlift|bicycle crunches|bent-over|russian twists|hanging knee raises/i, label: 'easy on your back' },
};

// Moves she can name. word: how she says it. moves: which library moves it means.
const MOVES = {
  jumping: { word: /\b(jump\w*|hops?|hopping|plyo\w*)\b/, moves: /jumping jacks|high knees/i },
  burpees: { word: /\bburpees?\b/, moves: /burpee/i },
  lunges: { word: /\blunges?\b/, moves: /lunge/i },
  squats: { word: /\bsquats?\b/, moves: /squat/i },
  'push-ups': { word: /\bpush[- ]?ups?\b/, moves: /push-up/i },
  planks: { word: /\bplanks?\b/, moves: /plank/i },
  crunches: { word: /\b(crunch\w*|sit[- ]?ups?)\b/, moves: /crunch|russian twists/i },
  dips: { word: /\bdips?\b/, moves: /\bdips\b/i },
  'step-ups': { word: /\bstep[- ]?ups?\b/, moves: /step-up/i },
  'mountain climbers': { word: /\bmountain climbers?\b/, moves: /mountain climbers/i },
  'glute bridges': { word: /\b(glute )?bridges?\b|\bhip thrusts?\b/, moves: /bridge|hip thrust/i },
};
const CARDIO_WORD = /\b(running|run|jogging|jog|cardio)\b/;

const AVOID_LEAD = /^(?:no|without|skip|avoid|nothing with|i hate|i don'?t like|i do not like|i dislike|i can'?t do|i cannot do|please no|not)\s+(.+)$/;
const LIKE_LEAD = /^(?:i (?:really |also )?(?:love|like|enjoy)|more|give me more|i want more)\s+(.+)$/;

function itemsIn(phrase) {
  const found = { moves: [], cardio: false };
  for (const part of phrase.split(/,|\band\b|\bor\b|&|\+|\//)) {
    const p = part.trim();
    if (!p) continue;
    const key = Object.keys(MOVES).find((k) => MOVES[k].word.test(p));
    if (key) found.moves.push(key);
    else if (CARDIO_WORD.test(p)) found.cardio = true;
    else if (Object.values(BODY).some((b) => b.said.test(p))) continue; // "no jumping, bad knees": the knees are read on their own
    else return null; // a word that is not a move (maybe food): not ours
  }
  return found.moves.length || found.cardio ? found : null;
}

// Returns null when the text is not about moves, else { avoid, like, cardio, clear, show }.
export function parseMovePrefs(text) {
  const t = String(text ?? '').toLowerCase().trim().replace(/[.!]+$/, '');
  if (/^(clear|reset) (my )?moves?( preferences?)?$/.test(t)) return { clear: true };
  if (/^(my )?moves?( preferences?)?$/.test(t)) return { show: true };
  const res = { avoid: [], like: [], cardio: undefined };
  // Body parts can sit anywhere in the sentence: "I have bad knees, no jumping please".
  for (const [key, b] of Object.entries(BODY)) if (b.said.test(t)) res.avoid.push(key);
  // Then each clause: "no jumping", "I love squats".
  for (const clause of t.split(/[.;!]|,\s*(?=(?:no|without|skip|avoid|i |more|please)\b)|\bbut\b/)) {
    const c = clause.trim().replace(/\bplease\b/g, '').replace(/\s+/g, ' ').trim();
    const a = c.match(AVOID_LEAD);
    const l = !a && c.match(LIKE_LEAD);
    const items = a ? itemsIn(a[1]) : l ? itemsIn(l[1]) : null;
    if (!items) continue;
    if (a) { res.avoid.push(...items.moves); if (items.cardio) res.cardio = false; }
    else { res.like.push(...items.moves); if (items.cardio) res.cardio = true; }
  }
  return res.avoid.length || res.like.length || res.cardio !== undefined ? res : null;
}

// Merge new prefs into the old ones. Saying "I like squats" undoes "no squats", and the other way round.
export function mergeMovePrefs(old, add) {
  const avoid = new Set(old?.avoid ?? []), like = new Set(old?.like ?? []);
  for (const k of add.avoid ?? []) { avoid.add(k); like.delete(k); }
  for (const k of add.like ?? []) { like.add(k); avoid.delete(k); }
  const moves = { avoid: [...avoid], like: [...like] };
  const cardio = add.cardio !== undefined ? add.cardio : old?.cardio;
  if (cardio !== undefined) moves.cardio = cardio;
  return moves;
}

const ruleFor = (k) => BODY[k]?.moves ?? MOVES[k]?.moves;
export const avoids = (prefs, name) => (prefs?.avoid ?? []).some((k) => ruleFor(k)?.test(name));
export const likes = (prefs, name) => (prefs?.like ?? []).some((k) => ruleFor(k)?.test(name));
export const hasMovePrefs = (prefs) => Boolean(prefs?.avoid?.length || prefs?.like?.length || prefs?.cardio !== undefined);

// "easy on your knees · no jumping · more squats · cardio finishers"
export function describeMovePrefs(prefs) {
  if (!hasMovePrefs(prefs)) return '';
  return [
    ...(prefs.avoid ?? []).map((k) => BODY[k]?.label ?? `no ${k}`),
    ...(prefs.like ?? []).map((k) => `more ${k}`),
    ...(prefs.cardio === true ? ['cardio finishers'] : prefs.cardio === false ? ['no cardio'] : []),
  ].join(' · ');
}

// The same, one item each, for the chips on the workout page. zh: Chinese.
const ZH_BODY = { knees: '照顾膝盖', wrists: '照顾手腕', back: '照顾腰背' };
const ZH_MOVE = { jumping: '跳跃', burpees: '波比跳', lunges: '弓步', squats: '深蹲', 'push-ups': '俯卧撑', planks: '平板支撑', crunches: '卷腹', dips: '臂屈伸', 'step-ups': '上台阶', 'mountain climbers': '登山跑', 'glute bridges': '臀桥' };
export function movePrefItems(prefs, { zh = false } = {}) {
  if (!hasMovePrefs(prefs)) return [];
  return [
    ...(prefs.avoid ?? []).map((k) => (zh ? ZH_BODY[k] ?? `不做${ZH_MOVE[k] ?? k}` : BODY[k]?.label ?? `no ${k}`)),
    ...(prefs.like ?? []).map((k) => (zh ? `多做${ZH_MOVE[k] ?? k}` : `more ${k}`)),
    ...(prefs.cardio === true ? [zh ? '加有氧' : 'cardio finishers'] : prefs.cardio === false ? [zh ? '不做有氧' : 'no cardio'] : []),
  ];
}

export const MOVE_HINT = '💡 Don\'t like a move? Say "no burpees" or "bad knees" and I\'ll swap it from now on.';
