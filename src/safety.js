// Pain and warning signs in her message. Pure functions: no I/O.
// "my knee hurts" gets a short safety note before the coach's normal reply.
// "chest pain", "can't breathe", "I feel faint" get only an urgent stop-and-get-help reply.
// "bad knees" alone is a lasting limit, not new pain: the coach just goes easy on them, with no note.
// Normal muscle soreness ("sore legs") is not pain here: it is part of training.

const URGENT = [
  /\bchest (?:pain|hurts?|hurting|is (?:tight|hurting)|feels tight|tightness|pressure)\b/,
  /\b(?:pain|tightness|pressure) in (?:my |the )?chest\b/,
  /\b(?:can'?t|cannot|could ?n'?t|struggling to|hard to) breathe\b|\b(?:trouble|difficulty) breathing\b|\bshort(?:ness)? of breath\b/,
  /\b(?:i'?m|i am|feel|feeling|felt|getting|got) (?:really |very |so |a bit |kinda |kind of )?faint\b/,
  /\b(?:passed out|fainted|blacked out)\b/,
  /\bheart (?:is )?(?:racing|pounding)\b.*\b(?:stop|won'?t|not slowing|scared)\b/,
  /胸口?(?:痛|疼|闷)|喘不(?:过|上)气|呼吸困难|晕倒|昏倒|心慌/,
];
// Dizzy or light-headed on its own: often not enough water or food. Calm steps first, and when to get help.
const DIZZY = /\b(?:dizzy|light-?headed|woozy)\b|头晕|眼前发黑/;
export const DIZZY_REPLY =
  "Please stop and sit or lie down for a few minutes 💛 Sip some water and eat something small, like fruit or crackers. " +
  "This often happens after a hard workout without enough food or water.\n" +
  "Call 911 (or your local emergency number) if it comes with chest pain, trouble breathing or fainting, or if it doesn't pass after you rest. " +
  "If it keeps happening, check with a doctor. No more training today.";

const PAIN = /\b(?:hurts?|hurting|pain|painful|aches?|aching|achy|injur(?:ed|y|ies)|sprain(?:ed)?|strain(?:ed)?|twisted|swollen|swelling|tweaked|pulled (?:a |my )?(?:muscle|hamstring|groin|calf|back))\b|疼|痛|受伤|扭伤|拉伤|肿/;
// "no pain", "it doesn't hurt anymore", "pain-free", "no pain no gain": not new pain.
const NOT_PAIN = /\b(?:no|not|without|never|doesn'?t|don'?t|didn'?t|won'?t|isn'?t|wasn'?t|stopped|no longer|anymore)\b[^.,!?]{0,20}\b(?:pain|hurt|hurts|hurting|ache|aches|aching|injur\w*)\b|\bpain[- ]free\b|\b(?:hurts?|pain|aches?) (?:is )?(?:gone|better|over)\b|不(?:疼|痛)了?|没(?:有)?(?:疼|痛)/;

const SORE_ONLY = /酸痛|好酸|肌肉酸|浑身酸|全身酸|\bdoms\b|\bsore\b|\bachy\b/;
const INJURY_HINT = /injur|sprain|strain|swollen|swelling|sharp|twisted|tweaked|pulled|knee|back|shoulder|ankle|neck|hip|wrist|受伤|扭伤|拉伤|肿|刺痛|膝|腰|背|肩|脚踝|脖|颈|髋|手腕/;

export const URGENT_REPLY =
  "Please stop and rest right now. Chest pain, trouble breathing or feeling faint can be serious. " +
  "If it is strong or does not pass in a few minutes, call 911 (or your local emergency number). " +
  "No workout today. Text me when you feel OK again.";

export const PAIN_NOTE =
  "Sorry it hurts. Stop any move that causes pain, and rest that spot today. " +
  "If the pain is sharp, swollen, or lasts more than a few days, please see a doctor or physical therapist.";

// null: nothing to add. 'urgent': warning signs. 'pain': new pain or an injury.
export function safetyLevel(text) {
  const t = String(text ?? '').toLowerCase();
  if (!t.trim()) return null;
  if (URGENT.some((re) => re.test(t))) return 'urgent';
  if (DIZZY.test(t)) return 'dizzy';
  // "全身酸痛", "achy from yesterday": normal muscle soreness, answered on its own (a gentle day), not an injury.
  if (SORE_ONLY.test(t) && !INJURY_HINT.test(t)) return null;
  if (PAIN.test(t) && !NOT_PAIN.test(t)) return 'pain';
  return null;
}

// Put the pain note before the first reply. Replies stay as they were otherwise.
export function withPainNote(replies) {
  if (!replies?.length) return replies;
  return [`${PAIN_NOTE}\n\n${replies[0]}`, ...replies.slice(1)];
}
