// Fridge to dinner: what you have -> 3 dish ideas -> pick 1/2/3 -> steps + only the missing items.
// Live: an open model on Nebius Token Factory writes the ideas. Its JSON is checked, and any idea
// that uses a food the person avoids is dropped on the server. Without a key, or when the model
// reply is broken, the built-in recipes answer instead and the result says so.

import { nebiusChat, nebiusReady, badgeText } from './nebius.js';
import { parsePantry, recipesFromPantry, labelOf, violatesAvoid, describeAvoid } from './food.js';

const SYSTEM = [
  'You help women cook healthy, simple meals from what they already have. You reply over iMessage.',
  'Read the message: what food they have, what they say they do NOT have, and any dish that is already cooked (stew, leftovers, soup).',
  'Return ONLY a JSON object, no other text, in exactly this shape:',
  '{"have":["food they have"],"lacking":["food they said they do not have"],"ideas":[{"name":"dish name","minutes":20,"uses":["foods from have"],"missing":["only foods they must buy"],"steps":["short step"],"kcal":500,"protein":30}]}',
  'Rules: exactly 3 ideas. Use ONLY the foods they have plus basic staples (oil, butter, salt, pepper, dried spices, soy sauce, vinegar, sugar, flour, water). Staples never go in "missing".',
  'Every idea should need nothing else, so "missing" is usually []. Only if that is truly impossible, one idea may list at most 2 missing foods.',
  'If they have an already cooked dish, idea 1 serves it as a balanced plate. Never use foods from "lacking". Never use foods they avoid.',
  '3 to 5 steps, each under 120 characters. Cook meat, fish and eggs through. kcal and protein are rough numbers for one serving.',
].join('\n');

// ---------- Split "I have X and Y, but no Z" into have / lacking text.
const LACK_RE = /\b(?:(?:i )?(?:don'?t|do not|dont|didn'?t) (?:have|got)|(?:i'?m |i am |we'?re )?(?:ran |run )?out of|no more|without|but no|and no)\b([^.;!?\n]*)|(?:^|[.,;!?]\s*)no\s+([^.;!?\n]*)/gi;
export function splitHaveLacking(text) {
  const lacking = [];
  const rest = String(text).replace(LACK_RE, (_, a, b) => { lacking.push((a ?? b ?? '').trim()); return ' . '; });
  return { haveText: rest, lackingText: lacking.join(', ') };
}

// ---------- Built-in ideas (simulated mode and fallback)
function ideaFromRecipe(r, have) {
  const set = new Set(have);
  return {
    name: r.name,
    minutes: r.min,
    uses: r.ing.filter(([k]) => set.has(k)).map(([k]) => labelOf(k)),
    missing: r.ing.filter(([k]) => !set.has(k)).map(([k]) => labelOf(k)),
    steps: r.steps,
    kcal: r.kcal,
    protein: r.protein,
  };
}

export function builtInIdeas({ text = '', pantry = [], avoid = {}, goal = null, lacking = [] }) {
  const { haveText, lackingText } = splitHaveLacking(text);
  const lack = [...new Set([...parsePantry(lackingText.toLowerCase()), ...parsePantry(lacking.join(', ').toLowerCase())])];
  const have = [...new Set([...parsePantry(haveText.toLowerCase()), ...parsePantry(pantry.join(', ').toLowerCase())])].filter((k) => !lack.includes(k));
  // Ideas that need nothing extra come first, then the ones that need the fewest things.
  const ideas = recipesFromPantry(have, { goal, avoid, lacking: lack })
    .map((m) => ideaFromRecipe(m.recipe, have))
    .sort((a, b) => a.missing.length - b.missing.length || b.uses.length - a.uses.length)
    .slice(0, 3);
  return { have: have.map(labelOf), lacking: lack.map(labelOf), ideas };
}

// ---------- Model output: check everything; anything off is dropped.
const str = (v, max) => (typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : null);
const strList = (v, max, n) => (Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : []);
const numIn = (v, lo, hi) => (Number.isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Math.round(Number(v)) : null);

export function parseModelIdeas(raw) {
  if (typeof raw !== 'string') return null;
  const body = raw.replace(/```(?:json)?/gi, '');
  const start = body.indexOf('{'), end = body.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let json;
  try { json = JSON.parse(body.slice(start, end + 1)); } catch { return null; }
  if (!json || !Array.isArray(json.ideas)) return null;
  const ideas = json.ideas.map((i) => {
    if (!i || typeof i !== 'object') return null;
    const name = str(i.name, 70);
    const steps = strList(i.steps, 240, 6);
    if (!name || steps.length < 1) return null;
    return {
      name, steps,
      minutes: numIn(i.minutes, 1, 240),
      uses: strList(i.uses, 50, 10),
      missing: strList(i.missing, 50, 6),
      kcal: numIn(i.kcal, 50, 2500),
      protein: numIn(i.protein, 0, 200),
    };
  }).filter(Boolean).slice(0, 3);
  if (!ideas.length) return null;
  return { have: strList(json.have, 50, 25), lacking: strList(json.lacking, 50, 15), ideas };
}

// Server-side safety: drop ideas with avoided foods or foods they said they don't have.
export function safeIdeas(ideas, { avoid = {}, lacking = [] }) {
  const lack = lacking.map((x) => x.toLowerCase());
  return ideas.filter((i) => {
    const all = [i.name, ...i.uses, ...i.missing, ...i.steps].join(' ');
    if (violatesAvoid(all, avoid)) return false;
    return !i.uses.some((u) => lack.some((l) => l && u.toLowerCase().includes(l)));
  });
}

function userPrompt({ text, pantry, avoid, goal, lacking }) {
  const lines = [`Message: ${text}`];
  if (pantry?.length) lines.push(`They also have (from earlier): ${pantry.join(', ')}`);
  if (lacking?.length) lines.push(`They said earlier they do NOT have: ${lacking.join(', ')}`);
  const a = describeAvoid(avoid);
  if (a) lines.push(`They avoid (diet/allergies): ${a}. Never use these.`);
  if (goal) lines.push(`Their goal: ${{ fat_loss: 'lose fat (filling, high protein)', muscle: 'build muscle (high protein)', strength: 'get stronger (protein + carbs)', health: 'feel healthier' }[goal] ?? goal}.`);
  return lines.join('\n');
}

// Main entry. llm: { fetchImpl, apiKey, baseUrl, model }.
// Returns { source: 'live' | 'simulated' | 'fallback', reason, have, lacking, ideas, telemetry }.
export async function fridgeIdeas({ text, pantry = [], avoid = {}, goal = null, lacking = [], llm = {}, clock }) {
  const builtIn = () => builtInIdeas({ text, pantry, avoid, goal, lacking });
  if (!nebiusReady(llm)) return { source: 'simulated', reason: 'no_key', ...builtIn(), telemetry: null };
  const res = await nebiusChat({
    fetchImpl: llm.fetchImpl, apiKey: llm.apiKey, baseUrl: llm.baseUrl, model: llm.model, clock,
    messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: userPrompt({ text, pantry, avoid, goal, lacking }) }],
  });
  if (!res.ok) return { source: 'fallback', reason: res.error, ...builtIn(), telemetry: res.telemetry };
  const parsed = parseModelIdeas(res.text);
  if (!parsed) return { source: 'fallback', reason: 'malformed', ...builtIn(), telemetry: res.telemetry };
  const allLacking = [...new Set([...lacking, ...parsed.lacking])];
  // Check "missing" ourselves: a main food in the dish name or its foods that she never said she has.
  const haveKeys = new Set([...parsePantry(splitHaveLacking(text).haveText.toLowerCase()), ...parsePantry(pantry.join(', ').toLowerCase())]);
  const checked = parsed.ideas.map((i) => {
    const needed = parsePantry([i.name, ...i.uses].join(', ').toLowerCase()).filter((k) => !haveKeys.has(k)).map(labelOf);
    const missing = [...i.missing];
    for (const n of needed) if (!missing.some((m) => m.toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes(m.toLowerCase()))) missing.push(n);
    return { ...i, missing };
  });
  const ideas = safeIdeas(checked, { avoid, lacking: allLacking }).sort((a, b) => a.missing.length - b.missing.length);
  if (!ideas.length) return { source: 'fallback', reason: 'unsafe', ...builtIn(), telemetry: res.telemetry };
  return { source: 'live', reason: null, have: parsed.have, lacking: allLacking, ideas, telemetry: res.telemetry };
}

// ---------- Text for iMessage
const NUM = ['1️⃣', '2️⃣', '3️⃣'];
export function formatIdeas(result, { hide = false, intro = null } = {}) {
  if (!result.ideas.length) {
    return "I couldn't find a dish with that yet. Tell me a few more things you have, like \"eggs, rice and spinach\".";
  }
  const lines = [intro ?? `🧊 ${result.ideas.length === 1 ? 'An idea' : `${result.ideas.length} ideas`} from what you have:`];
  result.ideas.forEach((i, n) => {
    const meta = [i.minutes && `${i.minutes} min`, !hide && i.kcal && `~${i.kcal} cal`].filter(Boolean).join(', ');
    lines.push(`${NUM[n]} ${i.name}${meta ? ` (${meta})` : ''}`);
    lines.push(`    ${i.missing.length ? `Need: ${i.missing.join(', ')}` : 'You have everything ✅'}`);
  });
  lines.push('', `Reply ${result.ideas.map((_, n) => n + 1).join(', ').replace(/, (\d)$/, ' or $1')} for the steps.`);
  if (result.source === 'live' && result.telemetry) lines.push(`⚡ Nebius · ${badgeText(result.telemetry)}`);
  return lines.join('\n');
}

export function formatPick(i, { hide = false, canAdd = true } = {}) {
  const meta = [i.minutes && `${i.minutes} min`, !hide && i.kcal && `about ${i.kcal} cal`, !hide && i.protein != null && `${i.protein} g protein`].filter(Boolean).join(' · ');
  const lines = [`🍳 ${i.name}${meta ? `\n⏱ ${meta}` : ''}`];
  if (i.uses.length) lines.push(`✅ From your kitchen: ${i.uses.join(', ')}`);
  lines.push('Steps:', ...i.steps.map((s, n) => `${n + 1}. ${s}`));
  if (i.missing.length) {
    lines.push('', `🛒 You still need: ${i.missing.join(', ')}`);
    if (canAdd) lines.push('Reply YES to add them to your grocery list.');
  } else {
    lines.push('', 'You have everything. Enjoy! 😋');
  }
  return lines.join('\n');
}
