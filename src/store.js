import fs from 'node:fs';
import path from 'node:path';

// Small JSON-file store for local use. Pass file=null for memory only (tests).
// Holds coach state per chat, seen event ids, and redacted turns. Never raw phone numbers.
export class Store {
  constructor(file = null) {
    this.file = file;
    this.data = { chats: {}, seen: [], turns: [] };
    if (file && fs.existsSync(file)) {
      try { this.data = { ...this.data, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch { /* start fresh */ }
    }
    this.seenSet = new Set(this.data.seen);
  }

  getChat(key) { return this.data.chats[key] ?? null; }
  setChat(key, state) { this.data.chats[key] = state; this.save(); }
  chatKeys() { return Object.keys(this.data.chats); }

  // Returns true the first time an id is seen, false on duplicates.
  markSeen(id) {
    if (this.seenSet.has(id)) return false;
    this.seenSet.add(id);
    this.data.seen.push(id);
    if (this.data.seen.length > 5000) this.seenSet.delete(this.data.seen.shift());
    this.save();
    return true;
  }

  // Workout pages: id -> { chatKey, workout, createdAt, status }. Keeps the newest 500.
  saveWorkout(id, record) {
    this.data.workouts ??= {};
    this.data.workouts[id] = record;
    const ids = Object.keys(this.data.workouts);
    if (ids.length > 3000) delete this.data.workouts[ids[0]];
    this.save();
  }
  getWorkout(id) { return this.data.workouts?.[id] ?? null; }

  addTurn(turn) {
    this.data.turns.push(turn);
    if (this.data.turns.length > 50) this.data.turns.shift();
    this.save();
  }
  lastTurns(n) { return this.data.turns.slice(-n); }

  save() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.data), { mode: 0o600 });
  }
}
