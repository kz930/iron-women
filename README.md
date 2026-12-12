# Iron Women

A strength coach for women in iMessage. Text your time and equipment, get a workout in seconds, reply DONE to log it. Streaks and difficulty adapt to your feedback. Built for Merry Shipmas (Linq "One Text Away").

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
