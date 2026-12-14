import { vi } from 'vitest';
import { handle, type Deps } from '../src/handler';
import { Limits, type Store } from '../src/limits';
import type { CounterApi, Env } from '../src/types';

export const ORIGIN = 'https://tahasiddiquiii.github.io';
export const SECRET = 'test-session-secret-0123456789-abcdef';

export class MemStore implements Store {
  m = new Map<string, unknown>();
  async get<T>(k: string) { return this.m.get(k) as T | undefined; }
  async put<T>(k: string, v: T) { this.m.set(k, v); }
  async deleteAll() { this.m.clear(); }
}

export const GOOD = 'Taha is a Forward Deployed Engineer with 4+ years in Python, FastAPI, React and AWS.\nSOURCES: resume, exp';

export function setup(over: Partial<Env> = {}, opts: { now?: number } = {}) {
  const env: Env = {
    AI: { run: vi.fn() },
    COUNTER: {} as DurableObjectNamespace,
    ALLOWED_ORIGINS: ORIGIN,
    TURNSTILE_SECRET: 'turnstile-secret',
    SESSION_SECRET: SECRET,
    GROQ_API_KEY: 'groq-key',
    ...over,
  };
  const limits = new Limits(new MemStore());
  const counter: CounterApi = {
    take: (h, g, n, m) => limits.take(h, g, n, m),
    exhaust: (p, n) => limits.exhaust(p, n),
    usage: (g, n) => limits.usage(g, n),
  };
  let now = opts.now ?? Date.UTC(2026, 11, 14, 8, 0, 30);
  const deps = {
    env,
    counter,
    workersAi: vi.fn(async () => GOOD),
    groq: vi.fn(async () => GOOD),
    verifyTurnstile: vi.fn(async (t: string) => t === 'ok-token'),
    now: () => now,
    log: vi.fn(),
  } satisfies Deps;
  const req = (path: string, init: RequestInit & { origin?: string | null; ip?: string } = {}) => {
    const headers = new Headers(init.headers);
    if (init.origin !== null) headers.set('origin', init.origin ?? ORIGIN);
    headers.set('cf-connecting-ip', init.ip ?? '203.0.113.7');
    return handle(new Request('https://chat.example.workers.dev' + path, { ...init, headers }), deps);
  };
  const session = async (ip?: string) => {
    const r = await req('/session', { method: 'POST', body: JSON.stringify({ turnstile: 'ok-token' }), ip });
    return ((await r.json()) as { session: string }).session;
  };
  const chat = async (q: unknown, s: string, extra: Record<string, unknown> = {}, ip?: string) =>
    req('/chat', { method: 'POST', body: JSON.stringify({ q, session: s, ...extra }), ip });
  const modelCalls = () => deps.workersAi.mock.calls.length + deps.groq.mock.calls.length;
  return { env, deps, limits, req, session, chat, modelCalls, setNow: (n: number) => { now = n; }, getNow: () => now };
}
