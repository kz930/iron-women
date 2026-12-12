import crypto from 'node:crypto';

// Stable, non-reversible person id: u_<24 hex> (HMAC-SHA256 with a server-side secret).
export function hashPerson(handle, secret) {
  if (!secret) throw new Error('PERSON_HASH_SECRET is not set');
  const normalized = String(handle).trim().toLowerCase();
  return 'u_' + crypto.createHmac('sha256', secret).update(normalized).digest('hex').slice(0, 24);
}

// Remove emails, phone-like numbers and URLs before anything is stored or shown.
export function redact(text) {
  return String(text ?? '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/https?:\/\/\S+/g, '[link]')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, '[number]');
}
