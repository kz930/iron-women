import crypto from 'node:crypto';

// Standard Webhooks verification, as documented by Linq:
// signed content = `${webhook-id}.${webhook-timestamp}.${rawBody}`, HMAC-SHA256 with the
// base64-decoded secret after "whsec_", base64 digest, header "v1,<sig>" (space-separated list).
export function verifyWebhook({ headers, rawBody, secret, nowSec, toleranceSec = 300 }) {
  if (!secret) return { ok: false, reason: 'not_configured' };
  const id = headers['webhook-id'];
  const ts = headers['webhook-timestamp'];
  const sigHeader = headers['webhook-signature'];
  if (!id || !ts || !sigHeader) return { ok: false, reason: 'missing_headers' };
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(nowSec - t) > toleranceSec) return { ok: false, reason: 'stale_timestamp' };
  const key = Buffer.from(secret.startsWith('whsec_') ? secret.slice(6) : secret, 'base64');
  const expected = crypto.createHmac('sha256', key).update(`${id}.${ts}.`).update(rawBody).digest();
  for (const entry of String(sigHeader).split(' ')) {
    const [version, sig] = entry.split(',');
    if (version !== 'v1' || !sig) continue;
    const got = Buffer.from(sig, 'base64');
    if (got.length === expected.length && crypto.timingSafeEqual(got, expected)) return { ok: true, id };
  }
  return { ok: false, reason: 'bad_signature' };
}

// For tests and the local signed-webhook simulator.
export function signWebhook({ id, ts, rawBody, secret }) {
  const key = Buffer.from(secret.slice(6), 'base64');
  return 'v1,' + crypto.createHmac('sha256', key).update(`${id}.${ts}.${rawBody}`).digest('base64');
}

// Accepts both documented message.received shapes (webhook versions 2026-02-03 and 2025-01-01).
export function normalizeInbound(event) {
  const d = event?.data ?? {};
  let chatId, messageId, sender, isFromMe, isGroup, parts, service;
  if (d.chat || d.sender_handle || Array.isArray(d.parts)) {
    chatId = d.chat?.id;
    messageId = d.id;
    sender = d.sender_handle?.handle;
    isFromMe = Boolean(d.sender_handle?.is_me) || d.direction === 'outbound';
    isGroup = Boolean(d.chat?.is_group);
    parts = d.parts;
    service = d.service;
  } else {
    chatId = d.chat_id;
    messageId = d.message?.id;
    sender = d.from ?? d.from_handle?.handle;
    isFromMe = Boolean(d.is_from_me);
    isGroup = Boolean(d.is_group);
    parts = d.message?.parts;
    service = d.service;
  }
  const text = (parts ?? [])
    .filter((p) => p?.type === 'text' && typeof p.value === 'string')
    .map((p) => p.value)
    .join(' ')
    .trim();
  // Photos and other files: Linq sends { type: 'media', url, mime_type } (HEIC arrives as JPEG).
  const media = (parts ?? [])
    .filter((p) => p && p.type && p.type !== 'text' && typeof p.url === 'string')
    .map((p) => ({ url: p.url, mime: typeof p.mime_type === 'string' ? p.mime_type : null }));
  const other = !text && !media.length && (parts ?? []).some((p) => p && p.type && p.type !== 'text');
  return { eventId: event?.event_id, eventType: event?.event_type, chatId, messageId, sender, isFromMe, isGroup, text: text || (other ? '[photo]' : ''), media, service };
}

export async function sendLinqMessage({ fetchImpl, baseUrl, token, chatId, text, idempotencyKey }) {
  const res = await fetchImpl(`${baseUrl}/chats/${encodeURIComponent(chatId)}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: { parts: [{ type: 'text', value: text }], idempotency_key: idempotencyKey } }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`linq_send_failed_${res.status}`);
}
