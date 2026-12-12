# Iron Women: "My progress" dashboard (spec for Shelled)

Paste everything below the line into app.shelled.ai.

---

Build a single-page, mobile-first web app: **"My progress"**, a companion dashboard for
**Iron Women**, an iMessage fitness and food coach for women. Users never log in. Each user opens a
private link the coach texts them (`/me/<token>`). The page shows what she logged by text: workouts
and food, for **Today**, **Week** and **Month**. All logging still happens in iMessage; this page
only reads data, plus "text the coach" shortcuts.

Plain HTML, CSS and JavaScript, no framework and no build step, so it can be dropped into an
existing Node server as one file. No external fonts, scripts or trackers.

## Data

On load, read the token from the URL path (`/me/<token>`) and `GET /api/me/<token>`.
For the Shelled preview, use the `SAMPLE` object at the end of this spec when the fetch fails
or when the URL has `?demo=1`. Keep all data logic in one `model` module so the API can be swapped.

Response shape:

```json
{
  "today": "2026-12-12",
  "timezone": "America/Los_Angeles",
  "weekStartsOn": 1,
  "botNumber": "+16506989504",
  "profile": { "goal": "fat_loss", "calorieTarget": 1650, "proteinTarget": 110, "hideNumbers": false },
  "streak": 4,
  "totalWorkouts": 23,
  "days": [
    {
      "date": "2026-12-12",
      "workouts": [
        { "type": "Strength: legs", "minutes": 30, "kcal": 210, "source": "coach" },
        { "type": "Run", "minutes": 25, "kcal": 250, "source": "self" }
      ],
      "food": [
        { "name": "Greek yogurt + berries", "kcal": 220, "protein": 18, "meal": "breakfast" },
        { "name": "Chicken burrito", "kcal": 800, "protein": 45, "meal": "lunch" }
      ]
    }
  ]
}
```

Rules for the data:
- `days` holds up to 92 days, newest first, and **only days with something logged**. A missing
  date means "nothing logged", which is not the same as "0 calories eaten". Never show a missing day
  as 0 kcal eaten.
- `goal` is one of `fat_loss`, `muscle`, `health`, `strength`.
- `calorieTarget` and `proteinTarget` may be `null` (she never set her body numbers).
- `hideNumbers: true` means she asked not to see calories. Then show **no calorie or protein
  numbers anywhere** (food items show names only, charts switch to "days logged" and minutes).
- `kcal` on a workout may be `null` (unknown). `meal` may be missing; group those as "Other".
- `source`: `coach` = a workout the coach planned and she finished; `self` = she texted it herself.
- All dates are local dates for her `timezone`. Do not convert them with the browser's time zone.

## Screens

Top: title "My progress", a small subtitle with her streak ("🔥 4-day streak · 23 workouts"), and a
3-way segmented control: **Today | Week | Month**. Remember the last choice in `localStorage`.
Below it, a date bar: `‹  Dec 7 – Dec 13  ›`. Arrows move one day, week or month. The right arrow
is disabled when the range includes `today`. A "Back to today" link appears once she moves away.

### Today (or any single day)
1. **Move** card: total minutes, total burned kcal (sum of known values; write "+ some not counted"
   if any workout has `kcal: null`), and a list of workouts with a small badge "Coach plan" or
   "You logged".
2. **Food** card: eaten kcal vs `calorieTarget` as a horizontal bar, protein vs `proteinTarget`,
   then the items grouped by meal (breakfast, lunch, dinner, snack, Other).
   - Over the target: bar turns amber, text "About 200 over. One day doesn't change much."
     Never red, never shaming words.
   - No target: show the totals and a hint "Text CALORIES to set a daily target."
3. **Nudge** row when the selected day is today and it's after 2 pm local with no lunch logged, or
   after 8 pm with no dinner: "Haven't logged dinner. What did you have?" with a button that opens
   `sms:<botNumber>&body=I had ` (iOS) so she can text it.
4. Empty day: friendly empty state, "Nothing logged on Tue Dec 8", plus two buttons:
   "Log a workout" (`sms:…&body=I did `) and "Log food" (`sms:…&body=I had `).

### Week
1. Summary row: workouts (count), active minutes, kcal burned, days with food logged ("5 of 7").
2. Bar chart, 7 columns (Mon–Sun per `weekStartsOn`): minutes moved per day. A dot marks days
   with food logged. Future days are drawn faded. Tapping a column opens that day (switches to Today
   view for that date, with a "‹ Back to week" link that returns to the same week).
3. Food: average kcal **on logged days only**, labelled "avg on 5 logged days". If a target exists,
   draw it as a dashed line on a second small chart of eaten kcal per day.
4. A one-line takeaway, picked by rules, not AI:
   - ≥3 workouts: "3 workouts this week. That's the habit that matters 💪"
   - 0 workouts and it's past Wednesday: "No workouts yet this week. Text WORKOUT for a 20-min one."
   - fewer than 3 days of food logged: "Log a few more meals and the numbers get more useful."

### Month
1. Calendar grid (weeks as rows, starting on `weekStartsOn`). Each day cell shows:
   a filled ring if she worked out, a small dot if food was logged, and today outlined.
   Days outside the month are faded; future days are empty. Tap a day to open it.
2. Totals: workouts, active minutes, kcal burned, longest streak inside the month (computed from
   the days with workouts), days with food logged.
3. A "Workout mix" list: count by type, top 5.

## States and edge cases (please handle all)
- Loading: skeleton cards, no layout jump.
- Error or 404 (bad or expired link): "This link has expired. Text DASHBOARD to the coach for a new
  one." with the sms button. Never show raw errors.
- Offline: keep showing the last data (cache the last response in `sessionStorage`) with a small
  "Offline · showing saved data" note.
- First-time user (`days` empty): one welcome card explaining "Text what you eat and how you move,
  and it shows up here", with both sms buttons.
- `hideNumbers: true` everywhere (see above).
- Month with no data, week that spans two months, a month starting on Sunday with `weekStartsOn: 1`,
  and the date bar at the oldest available day (left arrow disabled before 92 days back).
- Long food names: wrap to 2 lines, then ellipsis.
- Very large numbers or a bad value (negative, NaN, string): treat as unknown, don't crash.
- Respect `prefers-reduced-motion` and `prefers-color-scheme: dark`.
- Accessibility: every chart has a text equivalent (visually hidden table or `aria-label` per bar),
  controls reachable by keyboard, 44 px touch targets, contrast AA.

## Look
Warm and calm: cream background `#f6f1ea`, brown ink `#3b2a20`, accent `#8a5a3b`, amber `#c98a2b`
for "over", green `#4f7a52` for done. Rounded cards, system font, generous spacing.
No calorie number is ever the largest thing on the screen; movement and consistency come first.

## Privacy
- Add `<meta name="robots" content="noindex">`.
- Never put the token in a third-party request. No analytics.
- Footer: "Only people with this link can see this page. Text NEW LINK to the coach to change it."

## Sample data (`SAMPLE`)

Use dates relative to `today` so the demo always looks current. Include: a 4-day streak ending
today; a gap of 2 empty days last week; one day with food but no workout; one workout with
`kcal: null`; one food item with no `meal`; a day over the calorie target; at least 6 weeks of
history with a mix of types (Strength: legs, Strength: upper, Run, Walk, Yoga, Pilates);
`calorieTarget: 1650`, `proteinTarget: 110`, `botNumber: "+16506989504"`. Add a
`?demo=hidden` switch that sets `hideNumbers: true`, and `?demo=new` that returns empty `days`.
