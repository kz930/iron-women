import test from 'node:test';
import assert from 'node:assert/strict';
import { fridgeIdeas, parseModelIdeas, splitHaveLacking, builtInIdeas } from '../src/fridge.js';
import { nebiusChat, nebiusConfig } from '../src/nebius.js';
import { createApp, configFromEnv } from '../src/app.js';
import { Store } from '../src/store.js';

const NOW = new Date('2026-12-12T20:00:00Z');
const MODEL = 'meta-llama/Llama-3.3-70B-Instruct';
const llm = (fetchImpl) => ({ fetchImpl, apiKey: 'test-key', baseUrl: 'https://api.tokenfactory.nebius.com/v1', model: MODEL });

// A fake Nebius: answers with ideas built from the user's message, like the real model would.
function mockNebius({ content, usage = { prompt_tokens: 210, completion_tokens: 180 }, status = 200, model = MODEL } = {}) {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    const body = JSON.parse(opts.body);
    calls.push({ url, headers: opts.headers, body });
    if (status !== 200) return { ok: false, status, json: async () => ({}) };
    const userMsg = body.messages.find((m) => m.role === 'user').content;
    const text = typeof content === 'function' ? content(userMsg) : content;
    return { ok: true, status: 200, json: async () => ({ model, choices: [{ message: { content: text } }], ...(usage ? { usage } : {}) }) };
  };
  return { fetchImpl, calls };
}
const ideasJson = (names, extra = {}) => JSON.stringify({
  have: ['beef stew', 'rice'], lacking: ['broccoli'],
  ideas: names.map((name, i) => ({ name, minutes: 10 + i, uses: ['rice'], missing: i === 2 ? ['green onion'] : [], steps: ['Warm it up.', 'Serve.'], kcal: 500, protein: 30, ...extra })),
});

test('live: calls Nebius Token Factory and returns 3 ideas with the real model, latency and token usage', async () => {
  const { fetchImpl, calls } = mockNebius({ content: ideasJson(['Stew rice bowl', 'Stew fried rice', 'Stew soup']) });
  const res = await fridgeIdeas({ text: 'I have beef stew and rice. No broccoli.', llm: llm(fetchImpl) });
  assert.equal(res.source, 'live');
  assert.equal(res.ideas.length, 3);
  assert.equal(res.ideas[0].missing.length, 0); // need-nothing ideas first
  assert.equal(calls[0].url, 'https://api.tokenfactory.nebius.com/v1/chat/completions');
  assert.equal(calls[0].headers.Authorization, 'Bearer test-key');
  assert.equal(calls[0].body.model, MODEL);
  assert.match(calls[0].body.messages[0].content, /ONLY the foods they have/);
  assert.equal(res.telemetry.model, MODEL);
  assert.equal(res.telemetry.provider, 'nebius-token-factory');
  assert.ok(res.telemetry.latencyMs >= 0);
  assert.equal(res.telemetry.completionTokens, 180); // read from the response, never made up
  assert.equal(res.telemetry.promptTokens, 210);
});

test('changed input changes the prompt and the result', async () => {
  const { fetchImpl, calls } = mockNebius({ content: (msg) => ideasJson(/tofu/.test(msg) ? ['Tofu bowl', 'Tofu soup', 'Tofu scramble'] : ['Egg rice', 'Omelette', 'Egg soup']) });
  const a = await fridgeIdeas({ text: 'I have eggs and rice', llm: llm(fetchImpl) });
  const b = await fridgeIdeas({ text: 'I have tofu and mushrooms', llm: llm(fetchImpl) });
  assert.match(calls[0].body.messages[1].content, /eggs and rice/);
  assert.match(calls[1].body.messages[1].content, /tofu and mushrooms/);
  assert.equal(a.ideas[0].name, 'Egg rice');
  assert.equal(b.ideas[0].name, 'Tofu bowl');
});

test('malformed model output falls back to built-in recipes, labelled, with the real call time kept', async () => {
  for (const bad of ['Sorry, I cannot help.', '{"ideas": "three"}', '{"ideas":[{"name":""}]}', '```json\n{"ideas":[{"name": "x", "steps": [}\n```']) {
    const { fetchImpl } = mockNebius({ content: bad });
    const res = await fridgeIdeas({ text: 'I have chicken, rice and spinach', llm: llm(fetchImpl) });
    assert.equal(res.source, 'fallback', bad);
    assert.equal(res.reason, 'malformed');
    assert.ok(res.ideas.length > 0);
    assert.equal(res.telemetry.model, MODEL);
  }
  assert.equal(parseModelIdeas('```json\n' + ideasJson(['A', 'B', 'C']) + '\n```').ideas.length, 3); // fenced JSON is fine
});

test('failures: HTTP error, network error and no key are all handled; no token count is invented', async () => {
  const http = await fridgeIdeas({ text: 'I have eggs', llm: llm(mockNebius({ status: 500 }).fetchImpl) });
  assert.equal(http.source, 'fallback');
  assert.equal(http.reason, 'http_500');
  assert.equal(http.telemetry.completionTokens, null);
  const net = await fridgeIdeas({ text: 'I have eggs', llm: llm(async () => { throw new TypeError('fetch failed'); }) });
  assert.equal(net.reason, 'network');
  const off = await fridgeIdeas({ text: 'I have eggs', llm: {} });
  assert.equal(off.source, 'simulated');
  assert.equal(off.telemetry, null);
  const noUsage = await nebiusChat({ ...llm(mockNebius({ content: 'hi', usage: null }).fetchImpl), messages: [] });
  assert.equal(noUsage.telemetry.completionTokens, null);
  assert.equal(noUsage.telemetry.tokensPerSec, null);
  assert.equal(nebiusConfig({ NEBIUS_API_KEY: 'your-nebius-api-key', NEBIUS_MODEL_ID: 'x' }).apiKey, ''); // placeholders rejected
});

test('server-side safety: ideas with allergens, diet breaks or foods they lack are dropped', async () => {
  const content = JSON.stringify({ have: [], lacking: [], ideas: [
    { name: 'Peanut noodles', uses: ['noodles'], missing: [], steps: ['Add peanut butter.'] },
    { name: 'Chicken rice', uses: ['rice'], missing: ['chicken'], steps: ['Cook the chicken.'] },
    { name: 'Veggie rice', uses: ['rice', 'spinach'], missing: [], steps: ['Stir-fry.'] },
  ] });
  const res = await fridgeIdeas({ text: 'rice, noodles, spinach', avoid: { diet: 'vegetarian', items: ['peanut_butter'], other: [] }, llm: llm(mockNebius({ content }).fetchImpl) });
  assert.deepEqual(res.ideas.map((i) => i.name), ['Veggie rice']);
  const lack = await fridgeIdeas({ text: 'rice and spinach', lacking: ['spinach'], llm: llm(mockNebius({ content }).fetchImpl) });
  assert.ok(!lack.ideas.some((i) => i.uses.includes('spinach')));
});

test('built-in mode understands "no X" and "ran out of X"', () => {
  assert.deepEqual(splitHaveLacking('I have beef and rice. No broccoli').lackingText, 'broccoli');
  const r = builtInIdeas({ text: 'I have beef, rice and garlic. I ran out of broccoli' });
  assert.ok(r.lacking.includes('broccoli'));
  assert.ok(r.ideas.every((i) => !i.missing.includes('broccoli') && !i.uses.includes('broccoli')));
});

test('iMessage flow: 3 ideas -> pick 2 -> YES adds the missing items to a shared list page', async () => {
  const content = (msg) => JSON.stringify({ have: ['tofu', 'rice'], lacking: [], ideas: [
    { name: 'Tofu rice bowl', minutes: 15, uses: ['tofu', 'rice'], missing: [], steps: ['Fry tofu.', 'Serve on rice.'], kcal: 520, protein: 26 },
    { name: 'Mapo tofu', minutes: 20, uses: ['tofu', 'rice'], missing: ['chili bean paste', 'green onion'], steps: ['Make the sauce.', 'Simmer tofu.'], kcal: 560, protein: 28 },
    { name: 'Tofu soup', minutes: 15, uses: ['tofu'], missing: [], steps: ['Simmer.'], kcal: 300, protein: 20 },
  ] });
  const { fetchImpl } = mockNebius({ content });
  const config = { ...configFromEnv({ NEBIUS_API_KEY: 'test-key', NEBIUS_MODEL_ID: MODEL }), personHashSecret: 'x', publicBaseUrl: 'https://iron.example' };
  const store = new Store(null);
  const app = createApp({ config, store, fetchImpl, now: () => NOW });
  const chat = async (text) => (await app.brain({ text, session: 'fridge' })).body;
  await chat('skip');
  const ideas = await chat('I have tofu and rice');
  assert.equal(ideas.intent, 'fridge');
  assert.match(ideas.replies[0], /1️⃣ Tofu rice bowl[\s\S]*Reply 1, 2 or 3/);
  assert.match(ideas.replies[0], /⚡ Nebius · Llama-3.3-70B-Instruct · \d+\.\d s · 180 tokens/);
  assert.equal(ideas.nebius.source, 'live');
  const pick = await chat('3'); // sorted: the 2 need-nothing ideas first, Mapo tofu third
  assert.match(pick.replies[0], /Mapo tofu[\s\S]*You still need: chili bean paste, green onion[\s\S]*Reply YES/);
  const yes = await chat('yes');
  const link = yes.replies[0].match(/https:\/\/iron\.example\/g\/([A-Za-z0-9_-]{12})/);
  assert.ok(link, yes.replies[0]);
  assert.deepEqual(app.listView(link[1]).items.map((i) => i.name), ['chili bean paste', 'green onion']);
  const pantry = await chat('my pantry');
  assert.match(pantry.replies[0], /tofu, rice/);
});

test('browser demo: no login, labelled simulated without a key, live with one', async () => {
  const store = new Store(null);
  const sim = createApp({ config: { ...configFromEnv({}), personHashSecret: 'x' }, store, now: () => NOW });
  const s = await sim.fridgeDemo({ text: 'I have chicken, rice and spinach', avoid: 'peanuts' });
  assert.equal(s.status, 200);
  assert.equal(s.body.simulated, true);
  assert.equal(s.body.reason, 'no_key');
  assert.ok(s.body.ideas.length);
  assert.equal(s.body.telemetry, null);
  const live = createApp({ config: { ...configFromEnv({ NEBIUS_API_KEY: 'k', NEBIUS_MODEL_ID: MODEL }), personHashSecret: 'x' }, store, fetchImpl: mockNebius({ content: ideasJson(['A', 'B', 'C']) }).fetchImpl, now: () => NOW });
  const l = await live.fridgeDemo({ text: 'stew and rice' });
  assert.equal(l.body.simulated, false);
  assert.equal(l.body.telemetry.model, MODEL);
  assert.equal((await live.fridgeDemo({ text: '' })).status, 400);
});
