// Food photos: an open vision model on Nebius looks at the plate and estimates calories and macros.
// The photo is downloaded into memory, sent to the model once, and never saved or logged.
import { nebiusChat } from './nebius.js';

export const DEFAULT_VISION_MODEL = 'Qwen/Qwen3.8-27B';
const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED_HOSTS = /(^|\.)linqapp\.com$/i; // only Linq's own file server: never fetch a link someone typed

const SYSTEM = `You are a nutrition assistant. Look at the photo and estimate what the person is eating.
Reply with JSON only, no other text:
{"food": true, "items": [{"name": "fried egg", "portion": "2 eggs", "kcal": 180, "protein": 12, "carbs": 1, "fat": 14}], "tip": "one short, kind tip"}
Rules:
- One entry per food you can see (at most 8). Use short, plain names a friend would say.
- Estimate a normal portion from the plate size. Round kcal to the nearest 10 and grams to whole numbers.
- Drinks count too (coffee with milk, juice).
- The tip is one short, friendly sentence about protein, fiber or balance. Never shame. No dieting talk.
- If there is no food or drink in the photo, reply {"food": false}.`;

// A download from Linq's file server, or null. Never throws.
export async function downloadPhoto({ fetchImpl = fetch, url, token }) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'https:' || !ALLOWED_HOSTS.test(u.hostname)) return null;
  for (const headers of [{}, token ? { Authorization: `Bearer ${token}` } : null].filter(Boolean)) {
    try {
      const res = await fetchImpl(u.toString(), { headers, signal: AbortSignal.timeout(10000), redirect: 'follow' });
      if (res.status === 401 || res.status === 403) continue;
      if (!res.ok) return null;
      const mime = String(res.headers?.get?.('content-type') ?? '').split(';')[0].trim();
      const buf = Buffer.from(await res.arrayBuffer());
      if (!buf.length || buf.length > MAX_BYTES) return null;
      return { mime: /^image\//.test(mime) ? mime : 'image/jpeg', base64: buf.toString('base64') };
    } catch { return null; }
  }
  return null;
}

// "data:image/jpeg;base64,..." from the web demo, or null.
export function parseDataUrl(s) {
  const m = String(s ?? '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m || m[2].length > MAX_BYTES * 1.4) return null;
  return { mime: m[1], base64: m[2] };
}

const num = (v, max) => { const x = Math.round(Number(v)); return Number.isFinite(x) && x >= 0 && x <= max ? x : 0; };

// { ok: true, items, tip, telemetry } | { ok: true, notFood: true } | { ok: false, error }
export async function analyzeFoodPhoto({ fetchImpl = fetch, apiKey, baseUrl, model = DEFAULT_VISION_MODEL, photo, caption = '' }) {
  if (!photo) return { ok: false, error: 'no_photo' };
  const res = await nebiusChat({
    fetchImpl, apiKey, baseUrl, model, maxTokens: 1500, temperature: 0.2, timeoutMs: 30000,
    extra: { chat_template_kwargs: { enable_thinking: false }, reasoning_effort: 'low' },
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: [
        { type: 'text', text: caption ? `The person wrote: "${String(caption).slice(0, 200)}"` : 'What is in this photo?' },
        { type: 'image_url', image_url: { url: `data:${photo.mime};base64,${photo.base64}` } },
      ] },
    ],
  });
  if (!res.ok) return { ok: false, error: res.error, telemetry: res.telemetry };
  try {
    const text = res.text.replace(/<think>[\s\S]*?<\/think>/g, '');
    const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    if (json.food === false) return { ok: true, notFood: true, telemetry: res.telemetry };
    const items = (Array.isArray(json.items) ? json.items : [])
      .filter((i) => i && typeof i.name === 'string' && i.name.trim())
      .slice(0, 8)
      .map((i) => ({
        name: i.name.trim().toLowerCase().slice(0, 40),
        portion: typeof i.portion === 'string' ? i.portion.trim().slice(0, 30) : '',
        kcal: Math.round(num(i.kcal, 2500) / 10) * 10,
        protein: num(i.protein, 200), carbs: num(i.carbs, 400), fat: num(i.fat, 200),
      }))
      .filter((i) => i.kcal > 0);
    if (!items.length) return { ok: true, notFood: true, telemetry: res.telemetry };
    const tip = typeof json.tip === 'string' ? json.tip.trim().slice(0, 160) : '';
    return { ok: true, items, tip, telemetry: res.telemetry };
  } catch {
    return { ok: false, error: 'malformed', telemetry: res.telemetry };
  }
}

const n = (x) => x.toLocaleString('en-US');

// The reply text. The meal is logged as ONE entry, so UNDO removes the whole photo.
export function photoReplyLines(items, tip) {
  const t = items.reduce((s, i) => ({ kcal: s.kcal + i.kcal, protein: s.protein + i.protein, carbs: s.carbs + i.carbs, fat: s.fat + i.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  return {
    totals: t,
    lines: [
      '📸 Here\'s what I see:',
      ...items.map((i) => `• ${i.name}${i.portion ? ` (${i.portion})` : ''}: ~${n(i.kcal)} cal`),
      '',
      `Total: ~${n(t.kcal)} cal · ${t.protein} g protein · ${t.carbs} g carbs · ${t.fat} g fat`,
      ...(tip ? [`💡 ${tip}`] : []),
    ],
  };
}

export function mealName(items) {
  const names = items.map((i) => i.name);
  const s = names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : names[0];
  return `${s} (photo)`.slice(0, 60);
}
