// Move preferences she tells the coach in plain words: "bad knees", "no jumping", "I love squats".
// Stored as state.moves = { avoid: [...keys], like: [...keys], cardio: true|false|undefined }.
// Pure functions: no I/O. buildWorkout uses avoids()/likes() to pick moves.

// Body parts to go easy on, and which moves load them.
const BODY = {
  knees: { said: /\b(?:acl|mcl|meniscus|knee (?:surgery|replacement|op(?:eration)?)|patellofemoral|runner'?s knee|torn (?:my )?(?:acl|meniscus))\b|\b(bad|sore|weak|hurt(?:ing)?|injured|painful|dodgy|bum|old) knees?\b|\bknees? (?:pain|hurts?|injury|injuries|issues?|problems?)\b|\bmy knees? (?:hurt|are bad|is bad|ache)|膝盖?(?:有点|很|好|一直|老是)?(?:疼|痛|酸痛|不舒服|受过伤|受伤|不好)/, moves: /squat|lunge|step-up|wall sit|jumping jacks|high knees|leg press/i, label: 'easy on your knees' },
  wrists: { said: /\b(bad|sore|weak|hurt(?:ing)?|injured|painful) wrists?\b|\bwrists? (?:pain|hurts?|injury|issues?|problems?)\b|\bmy wrists? (?:hurt|are bad|is bad|ache)|手腕(?:有点|很|好|一直|老是)?(?:疼|痛|酸痛|不舒服|受过伤|受伤|不好)/, moves: /push-up|plank|mountain climbers|dips/i, label: 'easy on your wrists' },
  back: { said: /\b(?:herniated|bulging|slipped|ruptured) discs?\b|\bsciatica\b|椎间盘突出|\b(bad|sore|weak|hurt(?:ing)?|injured|painful) (?:lower )?back\b|\b(?:lower )?back (?:pain|hurts?|injury|issues?|problems?)\b|\bmy (?:lower )?back (?:hurts|is bad|aches)|(?:腰|背|后背|腰背)(?:有点|很|好|一直|老是)?(?:疼|痛|酸痛|不舒服|受过伤|受伤|不好)/, moves: /superman|romanian|deadlift|bicycle crunches|bent-over|russian twists|hanging knee raises/i, label: 'easy on your back' },
  shoulders: { said: /\b(bad|sore|weak|hurt(?:ing)?|injured|painful|frozen|dodgy) shoulders?\b|\bshoulders? (?:pain|hurts?|injury|injuries|issues?|problems?)\b|\bmy shoulders? (?:hurts?|are bad|is bad|aches?)|rotator cuff|肩膀?(?:有点|很|好|一直|老是)?(?:疼|痛|酸痛|不舒服|受过伤|受伤|不好)/, moves: /pike push-up|shoulder press|overhead press|\bdips\b|pull-up|pulldown|hanging|shoulder taps|bench press|push-ups?\b/i, label: 'easy on your shoulders' },
  neck: { said: /\b(bad|sore|stiff|weak|hurt(?:ing)?|injured|painful) neck\b|\bneck (?:pain|hurts?|injury|issues?|problems?)\b|\bmy neck (?:hurts|is bad|aches)|(?:脖子|颈椎|颈部)(?:有点|很|好|一直|老是)?(?:疼|痛|酸痛|不舒服|受过伤|受伤|不好)/, moves: /crunch|sit-up|superman|hanging|russian twists/i, label: 'easy on your neck' },
  hips: { said: /\b(bad|sore|weak|hurt(?:ing)?|injured|painful|tight) hips?\b|\bhips? (?:pain|hurts?|injury|issues?|problems?)\b|\bmy hips? (?:hurts?|are bad|is bad|aches?)|(?:髋|髋部|胯)(?:有点|很|好|一直|老是)?(?:疼|痛|酸痛|不舒服|受过伤|受伤|不好)/, moves: /lunge|step-up|high knees|mountain climbers|lateral band walks|jumping jacks/i, label: 'easy on your hips' },
  ankles: { said: /\b(?:plantar fasci\w*|achilles\w*|shin splints?|heel pain|bad feet|sore feet|flat feet)\b|\b(bad|sore|weak|hurt(?:ing)?|injured|painful|sprained|twisted|rolled) ankles?\b|\bankles? (?:pain|hurts?|injury|injuries|issues?|problems?|sprain)\b|\bmy ankles? (?:hurts?|are bad|is bad|aches?)|脚踝(?:有点|很|好|一直|老是)?(?:疼|痛|酸痛|不舒服|受过伤|受伤|不好)/, moves: /jumping jacks|high knees|lunge|step-up|mountain climbers/i, label: 'easy on your ankles' },
  // Diastasis recti (ab separation): no crunches, planks or hard core moves until a physio says OK.
  diastasis: { said: /\bdiastasis(?: recti)?\b|\b(?:ab|abdominal|tummy|stomach) (?:separation|gap)\b|腹直肌分离/, moves: /crunch|sit-up|v-up|plank|twist|knee raises|hanging|mountain climbers|russian|dead bugs|leg raises|bicycle/i, label: 'gentle on your core (ab separation)' },
  // Pregnancy and after a birth: no jumping, crunches, twists, lying face down or heavy hinging.
  pregnancy: { said: /^(?!.*\b(?:trying to (?:get|become) pregnant|want to (?:get|be|become) pregnant|ttc|trying to conceive|not pregnant|might be pregnant|could be pregnant|am i pregnant)\b|.*(?:备孕|想怀孕|没怀孕))(?:.*?)(?:\b(?:i'?m|i am|im)\s+(?:\d+\s+(?:weeks?|months?)\s+)?(?:pregnant|pregant|pregnat|pregnent|preggo|preggers|prego)\b|\b(?:pregnant|pregant|pregnat|pregnent)\b|\bexpecting a baby\b|怀孕|孕期|孕妇)/, moves: /jump|burpee|high knees|mountain climbers|crunch|sit-up|twist|knee raises|v-up|superman|snow angels|prone|plank|deadlift|romanian|bench press|floor press|dead bugs|bridge|pull-up|hanging/i, label: 'safe for pregnancy' },
  postpartum: { said: /\b(?:just|recently) had (?:a|my|the) baby\b|\bhad (?:a|my) baby (?:\d+|a few|two|three|six) (?:weeks?|months?) ago\b|\bpost[- ]?partum\b|\bgave birth\b|\bc-section\b|产后|坐月子|刚生/, moves: /jump|burpee|high knees|mountain climbers|crunch|sit-up|twist|knee raises|v-up|plank|hanging/i, label: 'gentle after your baby' },
};
// Not moves to drop: a reason to slow down. Told apart in the reply.
export const LIFE_STAGE = ['pregnancy', 'postpartum'];

// "my knees are fine now", "膝盖好了": that limit can go.
const HEALED = /\b(?:(?:is|are|feels?|feel|getting|got)\s+)?(?:fine|better|healed|recovered|okay|ok|good|all good)\s+now\b|\b(?:is|are) (?:healed|recovered|fine)\b|\bno longer (?:hurts?|sore|weak|injured)|\bdoesn'?t hurt (?:any ?more)?|^(?:forget|remove|clear|delete|drop) (?:about )?(?:my |the )?(?=(?:knees?|back|lower back|shoulders?|hips?|ankles?|neck|wrists?|feet|foot|elbows?|core)(?: limits?)?$)|好了|没事了|恢复了|不疼了|不痛了/;
const NOT_PREGNANT = /\b(?:no longer|not) pregnant\b|\bpregnancy off\b|\bpostpartum off\b|不再怀孕/;
// "so sore from yesterday": normal muscle soreness, not an injury.
export const SORE = /\b(?:sore|doms|achy|aching)\b|酸痛|好酸|肌肉酸|浑身酸|全身酸/;

// Two different wishes:
// - A weak or problem spot ("weak knees", "腿没力", "腰不好"): keep the hard moves out and add a GENTLE move that builds it up.
// - A muscle she wants stronger ("I want stronger legs", "加强腿部力量", "core strength"): add an extra NORMAL move for it.
// Joints (knees, back, hips, ankles, neck, shoulders) are always gentle, even for "stronger", to be safe.
const AREA = {
  knees: /\bknees?\b|膝/, back: /\b(?:lower )?back\b|腰|背/, core: /\bcore\b|\babs\b|核心|腹/, shoulders: /\bshoulders?\b|肩/,
  hips: /\bhips?\b|髋|胯/, ankles: /\bankles?\b|脚踝/, neck: /\bneck\b|脖子|颈/,
  legs: /\blegs?\b|\bthighs?\b|腿|下肢/, glutes: /\bglutes?\b|\bbutt\b|\bbooty\b|\bbum\b|臀/, arms: /\barms?\b|\bupper body\b|手臂|胳膊|上肢|上半身/,
};
const JOINTS = ['knees', 'back', 'hips', 'ankles', 'neck', 'shoulders'];
const WEAK = /\b(weak|weaker|rehab|recovering)\b|没力|无力|弱|不好|受过伤/;
const WANT = /\b(strengthen\w*|stronger|strength|build up|tone|toned|bigger|rounder|lift(?:ed)?|grow|firmer)\b|加强|强化|练强|力量/;
export const MORE_LABEL = { legs: 'leg', glutes: 'glute', arms: 'arm', core: 'core' };
export const STRENGTHEN = {
  knees: [['Glute bridges', 'reps'], ['Side-lying leg raises (each side)', 'reps'], ['Clamshells (each side)', 'reps']],
  back: [['Bird dogs (each side)', 'reps'], ['Dead bugs', 'reps'], ['Glute bridges', 'reps']],
  core: [['Dead bugs', 'reps'], ['Bird dogs (each side)', 'reps'], ['Side plank (each side)', 'hold']],
  shoulders: [['Wall angels', 'reps'], ['Prone Y-T raises', 'reps'], ['Reverse snow angels', 'reps']],
  hips: [['Clamshells (each side)', 'reps'], ['Side-lying leg raises (each side)', 'reps'], ['Glute bridges', 'reps']],
  ankles: [['Calf raises', 'reps'], ['Single-leg balance (each side)', 'hold']],
  neck: [['Chin tucks', 'reps'], ['Wall angels', 'reps']],
  legs: [['Glute bridges', 'reps'], ['Side-lying leg raises (each side)', 'reps'], ['Calf raises', 'reps']],
  glutes: [['Glute bridges', 'reps'], ['Clamshells (each side)', 'reps'], ['Side-lying leg raises (each side)', 'reps']],
};
const AREA_WORD = { knees: 'knees', back: 'back', core: 'core', shoulders: 'shoulders', hips: 'hips', ankles: 'ankles', neck: 'neck', legs: 'legs', glutes: 'glutes', arms: 'arms' };
export const areaWord = (k) => AREA_WORD[k] ?? k;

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
  // "no floor work" (an office, a dress, a dirty floor): only moves done standing, or against a wall or a chair.
  'floor moves': { word: /\bfloor(?: work| moves?| exercises?| stuff)?\b|\blying down\b|\bget(?:ting)? (?:down )?on the floor\b|\bon the ground\b|地上|趴着|躺着/, moves: /plank|(?<!wall |counter |incline )push-up|crunch|sit-up|dead bug|bridge|bird dog|superman|snow angel|mountain climber|cat-cow|child'?s pose|clamshell|side-lying|leg raise|russian twist|bicycle|v-up|cobra|knees-to-chest|figure-4|floor press|hip thrust|thread the needle|happy baby|supine|prone|lying|spinal twist|butterfly/i },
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
    else if (/^(?:i'?m|i am|im|at|in|it'?s|because|since)\b.{0,30}\b(?:office|work|desk|hotel|dress|skirt|apartment|neighbou?rs?|downstairs|carpet|dirty|outside|park|kids?|baby)\b/.test(p)) continue; // the reason, not a move
    else return null; // a word that is not a move (maybe food): not ours
  }
  return found.moves.length || found.cardio ? found : null;
}

// Returns null when the text is not about moves, else { avoid, like, cardio, clear, show }.
export function parseMovePrefs(text) {
  if (/\b(?:can'?t|cannot|can not|unable to) do (?:a single|one|even one|a) (?:push|pull)[- ]?ups?\b/.test(String(text ?? '').toLowerCase())) return null; // can't do one YET: build up, don't ban
  const t = String(text ?? '').toLowerCase().trim().replace(/[.!]+$/, '');
  if (/^(clear|reset) (my )?moves?( preferences?)?$/.test(t)) return { clear: true };
  if (/^(my )?moves?( preferences?)?$/.test(t)) return { show: true };
  // Healed: "my knees are fine now" removes the knee limits. "not pregnant anymore" too.
  if (NOT_PREGNANT.test(t)) return { healed: ['pregnancy', 'postpartum'] };
  if (HEALED.test(t)) {
    const healed = Object.keys(AREA).filter((k) => AREA[k].test(t));
    if (healed.length) return { healed };
  }
  const res = { avoid: [], like: [], cardio: undefined, strengthen: [], more: [] };
  // Body parts can sit anywhere in the sentence: "I have bad knees, no jumping please".
  for (const [key, b] of Object.entries(BODY)) if (b.said.test(t)) res.avoid.push(key);
  if (res.avoid.includes('postpartum')) res.avoid = res.avoid.filter((k) => k !== 'pregnancy');
  // A weak spot or a joint: gentle (and the hard moves out). A muscle she wants stronger: an extra normal move.
  const weak = WEAK.test(t), want = WANT.test(t);
  if (weak || want) for (const [key, re] of Object.entries(AREA)) if (re.test(t)) {
    if (JOINTS.includes(key) || (weak && key !== 'arms')) {
      res.strengthen.push(key);
      if (BODY[key] && !res.avoid.includes(key)) res.avoid.push(key);
    } else res.more.push(key);
  }
  // "quiet workout", "without making noise", "downstairs neighbors": no jumping.
  if (/\b(?:quiet|without (?:making )?(?:any )?noise|no noise|not (?:too )?loud|downstairs neighbou?rs?|neighbou?rs? (?:below|downstairs)|baby (?:is )?sleeping|thin floors?)\b|安静|不吵|楼下/.test(t) && !res.avoid.includes('jumping')) res.avoid.push('jumping');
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
  return res.avoid.length || res.like.length || res.cardio !== undefined || res.strengthen.length || res.more.length ? res : null;
}

// Merge new prefs into the old ones. Saying "I like squats" undoes "no squats", and the other way round.
export function mergeMovePrefs(old, add) {
  const avoid = new Set(old?.avoid ?? []), like = new Set(old?.like ?? []);
  if ((add.avoid ?? []).includes('postpartum')) avoid.delete('pregnancy'); // the baby is here
  for (const k of add.healed ?? []) avoid.delete(k);
  for (const k of add.avoid ?? []) { avoid.add(k); like.delete(k); }
  for (const k of add.like ?? []) { like.add(k); avoid.delete(k); }
  const strengthen = new Set([...(old?.strengthen ?? []), ...(add.strengthen ?? [])].filter((k) => !(add.healed ?? []).includes(k)));
  const more = new Set([...(old?.more ?? []), ...(add.more ?? [])]);
  const moves = { avoid: [...avoid], like: [...like], ...(strengthen.size ? { strengthen: [...strengthen] } : {}), ...(more.size ? { more: [...more] } : {}) };
  const cardio = add.cardio !== undefined ? add.cardio : old?.cardio;
  if (cardio !== undefined) moves.cardio = cardio;
  // Her doctor cleared her after the birth: keep that, unless she tells us about a new baby.
  if (old?.cleared && avoid.has('postpartum') && !(add.avoid ?? []).includes('postpartum')) moves.cleared = true;
  return moves;
}

// "Reverse lunges (each leg)" -> "lunges": the word she can text to skip it for good.
export const moveKeyFor = (name) => Object.keys(MOVES).find((k) => MOVES[k].moves.test(name)) ?? null;
const ruleFor = (k) => BODY[k]?.moves ?? MOVES[k]?.moves;
export const avoids = (prefs, name) => (prefs?.skipNames ?? []).includes(name) || (prefs?.avoid ?? []).some((k) => ruleFor(k)?.test(name));
export const likes = (prefs, name) => (prefs?.like ?? []).some((k) => ruleFor(k)?.test(name));
export const hasMovePrefs = (prefs) => Boolean(prefs?.avoid?.length || prefs?.like?.length || prefs?.cardio !== undefined || prefs?.strengthen?.length || prefs?.more?.length);

// "easy on your knees · no jumping · more squats · cardio finishers"
export function describeMovePrefs(prefs) {
  if (!hasMovePrefs(prefs)) return '';
  return [
    ...(prefs.avoid ?? []).map((k) => BODY[k]?.label ?? `no ${k}`),
    ...(prefs.strengthen ?? []).map((k) => `strengthening your ${areaWord(k)}`),
    ...(prefs.more ?? []).map((k) => `extra ${MORE_LABEL[k] ?? k} strength`),
    ...(prefs.like ?? []).map((k) => `more ${k}`),
    ...(prefs.cardio === true ? ['cardio finishers'] : prefs.cardio === false ? ['no cardio'] : []),
  ].join(' · ');
}

// The same, one item each, for the chips on the workout page. zh: Chinese.
const ZH_BODY = { pregnancy: '孕期安全', postpartum: '产后温和', knees: '照顾膝盖', wrists: '照顾手腕', back: '照顾腰背', shoulders: '照顾肩膀', neck: '照顾脖子', hips: '照顾髋部', ankles: '照顾脚踝' };
const ZH_AREA = { knees: '膝盖', back: '腰背', core: '核心', shoulders: '肩膀', hips: '髋部', ankles: '脚踝', neck: '脖子', legs: '腿部', glutes: '臀部', arms: '手臂' };
const ZH_MOVE = { jumping: '跳跃', burpees: '波比跳', lunges: '弓步', squats: '深蹲', 'push-ups': '俯卧撑', planks: '平板支撑', crunches: '卷腹', dips: '臂屈伸', 'step-ups': '上台阶', 'mountain climbers': '登山跑', 'glute bridges': '臀桥' };
export function movePrefItems(prefs, { zh = false } = {}) {
  if (!hasMovePrefs(prefs)) return [];
  return [
    ...(prefs.avoid ?? []).map((k) => (zh ? ZH_BODY[k] ?? `不做${ZH_MOVE[k] ?? k}` : BODY[k]?.label ?? `no ${k}`)),
    ...(prefs.strengthen ?? []).map((k) => (zh ? `加强${ZH_AREA[k] ?? k}` : `strengthening your ${areaWord(k)}`)),
    ...(prefs.more ?? []).map((k) => (zh ? `多练${ZH_AREA[k] ?? k}力量` : `extra ${MORE_LABEL[k] ?? k} strength`)),
    ...(prefs.like ?? []).map((k) => (zh ? `多做${ZH_MOVE[k] ?? k}` : `more ${k}`)),
    ...(prefs.cardio === true ? [zh ? '加有氧' : 'cardio finishers'] : prefs.cardio === false ? [zh ? '不做有氧' : 'no cardio'] : []),
  ];
}

export const MOVE_HINT = '💡 Don\'t like a move? Say "no burpees" or "bad knees" and I\'ll swap it from now on.';
