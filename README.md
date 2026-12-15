# Iron Women

**A fitness and food coach for women that lives in iMessage.** Text how much time you have and where you are, and get a workout made for you in seconds, with a link that times every move and counts out loud. It remembers your body, your equipment and your cycle, so every workout fits. No app, no login.

▶ **[Watch the 36-second demo](https://youtu.be/bpxCF9RWwU0)** · **Live:** https://iron-women-production.up.railway.app · **Text START to +1 (650) 698-9504**

Built for Merry Shipmas: Linq "One Text Away" (iMessage) and the Nebius open-model power-up.

## Try it in 30 seconds

1. Open the [live page](https://iron-women-production.up.railway.app) and scroll to **Try it right here** (or text START from an iPhone).
2. Say `hi`, then `20 min at home`. Open the workout link: the timer leads you through the warm-up, each move and the cool-down.
3. Reply `done, too easy`. It tells you exactly what changes next time, like "14 times (was 12)".
4. Try `bad knees`, `my knee hurts`, `stretch`, `20 min, small dumbbells` or `no weights`.

## What it does

**Workouts that fit you**
- A workout for your time, place and body part (`30 min at home, legs`, `45 min at the gym`), at your level.
- Moves rotate every workout. `too easy` / `too hard` changes the level and shows the new numbers.
- Remembers limits: `bad knees`, `no jumping`, `I love squats`. Those moves leave (or join) every workout.
- Remembers what you have at home. Dumbbells or bands go only where they help most (pulls, one squat or hinge), never in every move. `NO WEIGHTS` swaps today's workout to bodyweight; `EQUIPMENT` changes it.
- Every workout has a 3-minute warm-up and cool-down for the body part you trained, built into the timer.
- `STRETCH` or `20 min yoga`: a timed yoga & stretch session, easy on bad knees or wrists.
- Cycle-aware: tell it when your period started and low-energy days get lighter, with food tips for each phase.
- Safe when it hurts: "my knee hurts" gets "stop and rest, see a doctor if it lasts" first. Chest pain or feeling faint gets only a stop-and-get-help reply, never a workout.

**Food**
- Send a photo of your plate for calories, protein, carbs and fat. Photos are never saved.
- `I have chicken, rice and spinach`: 3 dinner ideas, the steps, and only what you still need to buy, on a shared grocery list.
- `MEALS`: a week of meals for your goal, with two choices for each meal.

**Habits**
- `DONE` logs it, with streaks and a weekly count. `ran 30 min` logs what you did on your own.
- Daily nudges at your time that stay quiet if you already trained. `DASHBOARD`: a private progress page (today, week, month, 8-week trend).
- English by default, Chinese if you write in Chinese.

The full list of texts is on the [live page](https://iron-women-production.up.railway.app#commands).

## How it is built

- **No dependencies.** Node 22, one HTTP server, plain HTML pages. `npm test` runs 148 offline tests.
- **Rules first, model second.** Tested rules in [`src/brain.js`](src/brain.js) decide every reply. An open model on Nebius only turns everyday wording into the bot's own commands ([`src/understand.js`](src/understand.js)), or answers small talk. Workouts, logs, levels and reminders always come from the rules.
- **Workouts** are built from a move library by body part, equipment, level, goal and her limits ([`src/brain.js`](src/brain.js), [`src/movePrefs.js`](src/movePrefs.js)). Warm-ups, cool-downs and yoga are in [`src/mobility.js`](src/mobility.js); pain and warning signs in [`src/safety.js`](src/safety.js).
- **iMessage** through Linq: Standard Webhooks signature check, de-duplication, then the reply ([`src/linq.js`](src/linq.js)).

## Nebius Token Factory

Open models on Nebius do four jobs. Each one has a built-in fallback, so the coach still answers if the model is off, slow or wrong.

| Job | File | Fallback |
|---|---|---|
| Understand everyday messages ("stop reminding me", "我要睡了 明天跑步") | [`src/understand.js`](src/understand.js) | the rules on her own words |
| Food photo → calories and macros | [`src/vision.js`](src/vision.js) | asks her to say it in words |
| Fridge to dinner: 3 ideas from what she has | [`src/fridge.js`](src/fridge.js) | built-in recipes |
| Replies in Chinese | [`src/understand.js`](src/understand.js) | English |

- Calls go to `POST https://api.tokenfactory.nebius.com/v1/chat/completions` from the server only ([`src/nebius.js`](src/nebius.js)), with a server-side `NEBIUS_API_KEY`. Only the message text is sent, never a phone number.
- Model answers must be JSON and are checked on the server. For fridge ideas, anything with an allergen, a diet break or a food she does not have is dropped.

**See it live (no login):** open [`/fridge`](https://iron-women-production.up.railway.app/fridge), press **Get 3 ideas**. The badge shows **Live · Nebius Token Factory** with the model, the seconds the call took and the completion tokens, all read from the real response. Add "peanuts" to allergies and run again: no idea uses peanuts. Without a key, results say **Simulated · built-in recipes**.

## Run locally

```bash
cp .env.example .env   # fill in PERSON_HASH_SECRET at minimum
npm start              # http://localhost:3000
npm test               # offline tests, no network
```

Add `NEBIUS_API_KEY`, `NEBIUS_MODEL_ID` and `NEBIUS_BASE_URL` to `.env` to turn on the model features.

## Routes

| Route | What it does |
|---|---|
| `GET /` | Public page: one-tap Text START, features, cheat sheet, web test, live mirror |
| `POST /api/brain` | `{ text, session }` → coach replies. Web test only; sends no iMessage |
| `POST /webhooks/linq` | Linq `message.received` webhook (signature checked, de-duplicated) |
| `GET /w/<id>` | Workout page: warm-up, moves and cool-down with a voice timer |
| `GET /m/<id>` | Meal page: a week of meals with two choices each |
| `GET /g/<id>` | Shared grocery list |
| `GET /me/<id>` | Private progress page |
| `GET /fridge` | Fridge-to-dinner demo on Nebius |
| `GET /sample` | A sample workout, no account |
| `GET /api/turns` | Last 5 iMessage turns, redacted (no phone numbers, emails or links) |
| `GET /api/health` | `{ ok: true }` |

## Safety and privacy

- Phone numbers are hashed (HMAC-SHA256 → `u_<24 hex>`) and never logged or stored in plain text.
- Weight, height and calories are optional. `DELETE MY DATA` erases height, weight and age. Food photos are never saved.
- Pain gets a safety note first; warning signs get a stop-and-get-help reply. Iron Women is a fitness guide, not medical advice.
- Real iMessage replies stay off until `LINQ_REPLIES_ENABLED=true`.

## Hosting on Railway (always on)

Linq only passes messages along, so this server has to run somewhere public and always on for replies and daily check-ins.

1. Create a Railway account at railway.com (you choose the plan; it costs money after the trial).
2. Log in: `npx @railway/cli@5 login`
3. Create the project and deploy: `npx @railway/cli@5 init -n iron-women` then `npx @railway/cli@5 up --detach`
4. Add a volume so data survives restarts: `npx @railway/cli@5 volume add -m /data`
5. Copy settings from `.env` without printing them: `npm run deploy:env`
6. Get a public address: `npx @railway/cli@5 domain`, then set `PUBLIC_BASE_URL` to it.
7. Point Linq at it (stores the signing secret on Railway, never printed): `npm run deploy:webhook -- https://<your-domain>`
8. Stop `npm run dev:linq` on your laptop, or both servers will reply.

Check it: `https://<your-domain>/api/health` should return `{"ok":true}`.
