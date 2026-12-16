// The chat model sometimes invents commands ("text RPE 7 after a set"). Before its reply goes out,
// every "text X" suggestion is tried on the real rules with a blank chat. A sentence that points
// to something the rules don't understand is dropped. Pure: nothing is saved.
import { handle } from './brain.js';

const SUGGEST = /\b(?:[Tt]ext|[Rr]eply|[Ss]end|[Tt]ype|[Ss]ay)(?: me)?:? (?:"([^"\n]{1,60})"|“([^”\n]{1,60})”|'([^'\n]{1,60})'|([A-Z][A-Z0-9 ]{1,30}[A-Z0-9])\b)/g;

export function knownCommand(phrase) {
  const p = String(phrase ?? '').trim();
  if (!p) return true;
  try {
    const r = handle(null, p, { now: new Date('2026-01-05T18:00:00Z'), tz: 'America/Los_Angeles' });
    return r.intent !== 'unknown';
  } catch { return false; }
}

export function realCommands(text) {
  if (!text) return text;
  const parts = text.split(/(?<=[.!?])\s+|\n/);
  const fake = (s) => /\b(?:remind\w*|nudge)\b/i.test(s) && /\b(?:water|hydrat\w*|drink|sleep|bed|medic\w*|pills?|meals?)\b|💧/i.test(s) && !/\bcan'?t\b|\bcannot\b/i.test(s);
  const claims = (s) => /^\W*(?:updated|done|all set|changed)\b|\b(?:i'?ve|i have|i) (?:updated|changed|set|saved|moved|switched|scheduled)\b|\bi'?ll (?:now )?(?:remind|text|send) you\b.*\b(?:at|every)\b|\b(?:is|are) (?:now )?(?:set|updated|saved)\b|\b(?:coming (?:right )?up|on (?:its|their|the) way)\b/i.test(s.replace(/[’‘]/g, "'"));
  const keep = parts.map((s, i) => {
    if (claims(s)) return false; // the chat can't change settings: only commands do
    // A reminder it can't send ("Want a hydration reminder? Text ..."), and the "Text ..." right after it.
    if (fake(s) || (i > 0 && fake(parts[i - 1]) && /\b(?:remind\w*|nudge|workout \d)/i.test(s))) return false;
    // "workout 7am" is a daily workout reminder, nothing else: keep it only where the sentence says so.
    if (/workout \d{1,2}(?::\d\d)?\s*(?:am|pm)/i.test(s) && !/\b(?:remind\w*|nudge)\b/i.test(s)) return false;
    for (const m of s.matchAll(SUGGEST)) {
      if (m[4]) { // capitals: "DONE I" may run into the next word, so try shorter ones too
        const cut = m[4].replace(/ (?:I|A|AND|OR|THEN|TO|IF|SO|IT)$/, '');
        if (!knownCommand(m[4]) && !knownCommand(cut)) return false;
      } else if (!knownCommand(m[1] ?? m[2] ?? m[3])) return false;
    }
    return true;
  });
  // "Want a simple plan?" whose answer was just dropped: drop the question too.
  for (let i = 0; i < parts.length - 1; i += 1) if (keep[i] && !keep[i + 1] && /^(?:want|need|ready|shall|would you like|how about)\b[^?]*\?\s*\S*$/i.test(parts[i])) keep[i] = false;
  const kept = parts.filter((_, i) => keep[i]);
  return kept.length ? kept.join(' ').replace(/ {2,}/g, ' ').trim() : null;
}
