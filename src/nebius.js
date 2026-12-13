// Nebius Token Factory: one OpenAI-compatible chat call, run on the server only.
// Returns the text plus telemetry read from the real response: model, latency and token usage.
// Token counts come only from the response's `usage` field. If it is missing, they stay null.

export const NEBIUS_DEFAULT_BASE_URL = 'https://api.tokenfactory.nebius.com/v1';
const PLACEHOLDERS = new Set(['', 'your-nebius-api-key', 'your-active-nebius-model-id', 'changeme']);

export function nebiusConfig(env = process.env) {
  const apiKey = (env.NEBIUS_API_KEY ?? '').trim();
  const model = (env.NEBIUS_MODEL_ID ?? env.NEBIUS_MODEL ?? '').trim();
  const ok = !PLACEHOLDERS.has(apiKey) && !PLACEHOLDERS.has(model);
  return { apiKey: ok ? apiKey : '', model: ok ? model : '', baseUrl: (env.NEBIUS_BASE_URL || NEBIUS_DEFAULT_BASE_URL).replace(/\/$/, '') };
}

export const nebiusReady = (cfg) => Boolean(cfg?.apiKey && cfg?.model && cfg?.baseUrl);

// messages: [{ role, content }]. Never throws: { ok, text, telemetry, error }.
export async function nebiusChat({
  fetchImpl = fetch, apiKey, baseUrl = NEBIUS_DEFAULT_BASE_URL, model, messages,
  maxTokens = 700, temperature = 0.3, timeoutMs = 12000, clock = () => performance.now(), extra = {},
}) {
  const started = clock();
  const telemetry = (data = {}) => {
    const latencyMs = Math.round(clock() - started);
    const completionTokens = Number.isFinite(data.usage?.completion_tokens) ? data.usage.completion_tokens : null;
    const promptTokens = Number.isFinite(data.usage?.prompt_tokens) ? data.usage.prompt_tokens : null;
    return {
      provider: 'nebius-token-factory',
      live: true,
      model: data.model || model,
      latencyMs,
      promptTokens,
      completionTokens,
      tokensPerSec: completionTokens != null && latencyMs > 0 ? Math.round((completionTokens / latencyMs) * 10000) / 10 : null,
    };
  };
  if (!apiKey || !model) return { ok: false, error: 'not_configured', telemetry: null };
  try {
    const res = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature, ...extra }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { ok: false, error: `http_${res.status}`, telemetry: telemetry() };
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'empty_reply', telemetry: telemetry(data) };
    return { ok: true, text: text.trim(), telemetry: telemetry(data) };
  } catch (err) {
    return { ok: false, error: err?.name === 'TimeoutError' ? 'timeout' : 'network', telemetry: telemetry() };
  }
}

// "Llama-3.3-70B-Instruct · 1.4 s · 412 tokens"
export function badgeText(t) {
  if (!t) return '';
  const name = String(t.model).split('/').pop();
  const parts = [name, `${(t.latencyMs / 1000).toFixed(1)} s`];
  if (t.completionTokens != null) parts.push(`${t.completionTokens} tokens`);
  return parts.join(' · ');
}
