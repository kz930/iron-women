// Fix small typos in short commands: "settngs", "dashbord", "i finsihed", "Settings!".
// Used only as a second try, when the text as written meant nothing to the coach,
// so a real word ("period starts") is never changed into a command ("stats").
const WORDS = ['tone', 'toned', 'toning', 'settings', 'dashboard', 'reminders', 'summary', 'morning', 'stats', 'streak', 'progress', 'meals',
  'grocery', 'list', 'cycle', 'moves', 'clear', 'goals', 'undo', 'done', 'finished', 'workout', 'skip', 'help', 'sample'];

// Edit distance where swapping two neighbours counts as one edit.
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function fixWord(w) {
  if (w.length < 4 || WORDS.includes(w)) return w;
  const limit = w.length >= 8 ? 2 : 1;
  let best = null, bestD = limit + 1;
  for (const c of WORDS) {
    const dd = distance(w, c);
    if (dd < bestD) { best = c; bestD = dd; }
  }
  return best ?? w;
}

// Returns the fixed text, or null when there is nothing to fix. Only short messages (up to 4 words).
export function fixTypos(text) {
  const t = String(text ?? '').toLowerCase().trim().replace(/[!?.,]+$/, '');
  const words = t.split(/\s+/);
  if (!t || words.length > 4 || !/^[a-z' ]+$/.test(t)) return null;
  const fixed = words.map(fixWord).join(' ');
  return fixed !== String(text).toLowerCase().trim() ? fixed : null;
}
