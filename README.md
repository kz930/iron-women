# Iron Women

A strength coach for women in iMessage. Text your time and equipment, get a workout in seconds, reply DONE to log it. Streaks and difficulty adapt to your feedback. Built for Merry Shipmas (Linq "One Text Away").

▶ **[Watch the 36-second demo video](https://youtu.be/bpxCF9RWwU0)** · Live: https://iron-women-production.up.railway.app · Text START to +1 (650) 698-9504

## Run locally

```bash
cp .env.example .env   # fill in PERSON_HASH_SECRET at minimum
npm start              # http://localhost:3000
npm test               # offline tests, no network
```

No dependencies. Node 22+.

## Routes

| Route | What it does |
|---|---|
| `GET /` | Public companion page: one-tap Text START, web test, live mirror |
| `GET /api/health` | `{ ok: true }` |
| `GET /api/turns` | Last 5 iMessage turns, redacted (no phone numbers, emails or links) |
| `POST /api/brain` | `{ text, session }` → coach replies. Web simulation only; sends no iMessage |
| `POST /webhooks/linq` | Linq `message.received` webhook (Standard Webhooks signature verified, deduplicated) |

## Safety

- Real iMessage replies stay off until `LINQ_REPLIES_ENABLED=true`.
- Phone numbers are hashed (HMAC-SHA256 → `u_<24 hex>`) and never logged or sent to Merry Shipmas.
- Tracking failures never block a reply.

## Hosting on Railway (always on)

Linq only passes messages along; this server has to run somewhere public and always on,
so replies and the 8 am / 9 pm check-ins keep working when your laptop is closed.

1. Create a Railway account at railway.com (you choose the plan; it costs money after the trial).
2. Log in: `npx @railway/cli@5 login`
3. Create the project and deploy: `npx @railway/cli@5 init -n iron-women` then `npx @railway/cli@5 up --detach`
4. Add a volume so data survives restarts: `npx @railway/cli@5 volume add -m /data`
5. Copy settings from `.env` without printing them: `npm run deploy:env`
6. Get a public address: `npx @railway/cli@5 domain`, then set `PUBLIC_BASE_URL` to it.
7. Point Linq at it (stores the signing secret on Railway, never printed): `npm run deploy:webhook -- https://<your-domain>`
8. Stop `npm run dev:linq` on your laptop, or both servers will reply.

Check it: `https://<your-domain>/api/health` should return `{"ok":true}`.

## Nebius Power-Up: fridge to dinner

Text what's in your fridge, get 3 dish ideas, reply 1/2/3 for the steps and only the missing
ingredients, then reply YES to add them to a shared grocery list. It remembers your pantry,
diet and allergies. The ideas come from an open model on **Nebius Token Factory**.

- Server call: [`src/nebius.js`](src/nebius.js) → `POST https://api.tokenfactory.nebius.com/v1/chat/completions`
  with `NEBIUS_MODEL_ID` and a server-only `NEBIUS_API_KEY` (never sent to the browser).
- Feature: [`src/fridge.js`](src/fridge.js). The model must answer in JSON. Every reply is checked; broken
  JSON, an HTTP error or a timeout falls back to the built-in recipes, and ideas that use an
  allergen, a diet break or a food the user doesn't have are dropped on the server.
- Prefers dishes that use **only** what you have (plus staples like oil, salt and spices).
- Browser demo (no login): `/fridge`. Shared grocery list: `/g/<id>`.
- iMessage: "I have tofu, rice and kimchi" → `1`/`2`/`3` → `YES`. `MY PANTRY`, `CLEAR PANTRY`.

### Run it

```bash
npm start            # then open http://localhost:3000/fridge
npm test             # offline tests with a mock Nebius (success, changed input, malformed, failures)
```

Without `NEBIUS_API_KEY`, results are labelled **Simulated · built-in recipes**. With a key, they
show **Live · Nebius Token Factory** plus the model name, the time the call took and the token
count, all read from the real response (`model`, wall-clock latency, `usage.completion_tokens`).
If the response has no `usage`, no token count is shown; nothing is estimated.

### Verify real token usage

1. Put `NEBIUS_API_KEY`, `NEBIUS_MODEL_ID` (an active model from the Token Factory catalog) and
   `NEBIUS_BASE_URL` in `.env`, then `npm start`.
2. On `/fridge`, press **Get 3 ideas**. The badge shows the model, seconds and completion tokens.
3. The server log prints one line per call: `nebius demo source=live <model> · 1.4 s · 180 tokens`.
4. In the Nebius Token Factory console, open usage/billing: the request count and tokens for that
   model go up by the same amount.

### 30-second walkthrough for judges

1. Open `/fridge`. The example says "beef stew, rice, salad, eggs and spinach. No broccoli."
2. Press **Get 3 ideas**: 3 dishes appear, need-nothing ideas first, with the ⚡ Live badge
   (model, seconds, tokens).
3. Add "peanuts" to allergies and run again: no idea uses peanuts.
4. Tap an idea that needs something, then **Yes, add to my grocery list** → open the shared list
   and tick an item off.
5. On iMessage, the same flow: "I have tofu and rice" → `2` → `YES`.
