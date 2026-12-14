import { TURNSTILE_URL } from './config';

const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

// A salted hash, so counters never hold a raw IP address.
export async function hashIp(secret: string, ip: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(secret + '|' + ip));
  return [...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i += 1) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// After one Turnstile check, the page gets a short-lived token tied to the visitor's hashed IP.
export async function makeSession(secret: string, ipHash: string, nowMs: number, ttlSec: number): Promise<string> {
  const body = Math.floor(nowMs / 1000 + ttlSec) + '.' + ipHash;
  return body + '.' + (await hmac(secret, body));
}

export async function readSession(secret: string, token: unknown, ipHash: string, nowMs: number): Promise<boolean> {
  if (typeof token !== 'string' || token.length > 200) return false;
  const [exp, hash, sig] = token.split('.');
  if (!exp || !hash || !sig || hash !== ipHash) return false;
  if (Number(exp) * 1000 < nowMs) return false;
  return safeEqual(sig, await hmac(secret, exp + '.' + hash));
}

export async function verifyTurnstile(secret: string, token: string, ip: string): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  try {
    const res = await fetch(TURNSTILE_URL, { method: 'POST', body: form });
    const out = (await res.json()) as { success?: boolean };
    return out.success === true;
  } catch {
    return false;
  }
}
