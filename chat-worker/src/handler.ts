import { LIMITS, LINES } from './config';
import { capitalizeFirst, checkAnswer, guessCites, parseReply } from './checks';
import { checkInput, greetingReply, looksLikeInjection } from './guard';
import { ModelError } from './models';
import { buildMessages, type ChatMessage } from './prompt';
import { hashIp, makeSession, readSession, safeEqual } from './session';
import type { ChatResult, CounterApi, Env, ModelChoice, Models, Provider, Usage } from './types';

export interface Deps {
  env: Env;
  counter: CounterApi;
  workersAi: (m: ChatMessage[]) => Promise<string>;
  groq: (m: ChatMessage[]) => Promise<string>;
  verifyTurnstile: (token: string, ip: string) => Promise<boolean>;
  now: () => number;
  log?: (event: Record<string, unknown>) => void;
}

const MAX_BODY = 4096;

function allowedOrigin(env: Env, origin: string | null): string | null {
  if (!origin) return null;
  const list = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.includes(origin) ? origin : null;
}

function json(body: unknown, status: number, origin: string | null, usage?: Usage): Response {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', vary: 'Origin' });
  if (origin) {
    h.set('access-control-allow-origin', origin);
    h.set('access-control-expose-headers', 'x-usage-percent, x-usage-state');
  }
  if (usage) {
    h.set('x-usage-percent', String(usage.percentLeft));
    h.set('x-usage-state', usage.state);
  }
  return new Response(JSON.stringify(body), { status, headers: h });
}

// Live answers need a Turnstile secret and a session secret. Without them the page stays in scripted mode.
const liveConfigured = (env: Env) => Boolean(env.TURNSTILE_SECRET && env.SESSION_SECRET && (env.SESSION_SECRET?.length ?? 0) >= 32);
const groqEnabled = (env: Env) => Boolean(env.GROQ_API_KEY);
const models = (env: Env): Models => ({ workers_ai: true, groq: groqEnabled(env) });
const unavailable: Usage = { state: 'unavailable', percentLeft: 0 };

async function readBody(req: Request): Promise<unknown> {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > MAX_BODY) return null;
  const text = await req.text();
  if (text.length > MAX_BODY) return null;
  try { return JSON.parse(text); } catch { return null; }
}

export async function handle(req: Request, d: Deps): Promise<Response> {
  const { env } = d;
  const url = new URL(req.url);
  const evalToken = req.headers.get('x-eval-token');
  const isEval = Boolean(env.EVAL_TOKEN && env.EVAL_TOKEN.length >= 24 && evalToken && safeEqual(evalToken, env.EVAL_TOKEN));
  const origin = allowedOrigin(env, req.headers.get('origin'));

  if (req.method === 'OPTIONS') {
    if (!origin) return new Response(null, { status: 403 });
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers': 'content-type',
        'access-control-max-age': '86400',
        vary: 'Origin',
      },
    });
  }
  if (!origin && !isEval) return json({ error: 'forbidden' }, 403, null);

  const ip = req.headers.get('cf-connecting-ip') || '';
  const now = d.now();

  if (url.pathname === '/status' && req.method === 'GET') {
    if (!liveConfigured(env)) return json({ usage: unavailable }, 200, origin, unavailable);
    const usage = await d.counter.usage(groqEnabled(env), now);
    return json({ usage, models: models(env) }, 200, origin, usage);
  }

  if (url.pathname === '/session' && req.method === 'POST') {
    if (!liveConfigured(env)) return json({ error: 'not_configured', usage: unavailable }, 503, origin, unavailable);
    const body = (await readBody(req)) as { turnstile?: unknown } | null;
    const token = typeof body?.turnstile === 'string' ? body.turnstile : '';
    if (!(await d.verifyTurnstile(token, ip))) return json({ error: 'challenge_failed' }, 401, origin);
    const ipHash = await hashIp(env.SESSION_SECRET!, ip);
    const session = await makeSession(env.SESSION_SECRET!, ipHash, now, LIMITS.sessionTtlSec);
    const usage = await d.counter.usage(groqEnabled(env), now);
    return json({ session, ttlSec: LIMITS.sessionTtlSec, usage, models: models(env) }, 200, origin, usage);
  }

  if (url.pathname !== '/chat' || req.method !== 'POST') return json({ error: 'not_found' }, 404, origin);
  if (!liveConfigured(env) && !isEval) return json({ mode: 'scripted', reason: 'unavailable', usage: unavailable }, 200, origin, unavailable);

  const body = await readBody(req);
  const input = checkInput(body);
  if (!input.ok) return json({ error: input.error }, 400, origin);

  let ipHash = '';
  if (!isEval) {
    ipHash = await hashIp(env.SESSION_SECRET!, ip);
    if (!(await readSession(env.SESSION_SECRET!, (body as { session?: unknown }).session, ipHash, now))) {
      return json({ error: 'session' }, 401, origin);
    }
  }

  const reply = (r: ChatResult) => {
    d.log?.({ mode: r.mode, reason: r.mode === 'scripted' ? r.reason : undefined, usage: r.usage.state });
    return json(r, 200, origin, r.usage);
  };

  // Injection attempts never reach a model and don't use up the day's answers.
  // Earlier turns come from the visitor's browser, so their answers are checked as well as their questions.
  if (looksLikeInjection(input.q, ...input.history.flatMap((t) => [t.q, t.a]))) {
    const usage = await d.counter.usage(groqEnabled(env), now);
    return reply({ mode: 'refusal', answer: LINES.blocked, cites: [], usage });
  }

  // A plain greeting gets a fixed welcome, with no model call and no count.
  const hello = greetingReply(input.q);
  if (hello) {
    const usage = await d.counter.usage(groqEnabled(env), now);
    return reply({ mode: 'live', answer: hello, cites: [], usage });
  }

  // The model the visitor picked in the dropdown. Anything else, or Groq with no key set, means auto.
  const asked = (body as { model?: unknown }).model;
  const prefer: ModelChoice = asked === 'workers_ai' || (asked === 'groq' && groqEnabled(env)) ? asked : 'auto';
  const gate = await d.counter.take(ipHash, groqEnabled(env), now, prefer);
  if (!gate.ok) return reply({ mode: 'scripted', reason: gate.reason, usage: gate.usage });

  const messages = buildMessages(input.q, input.history);
  let raw: string | null = null;
  let used: Provider | null = null;
  // The model the counter picked first, then the other one if it still has answers left today.
  const order: Provider[] = gate.backup ? [gate.provider, gate.backup] : [gate.provider];
  for (const p of order) {
    if (p === 'groq' && !groqEnabled(env)) continue;
    try {
      raw = await (p === 'workers_ai' ? d.workersAi(messages) : d.groq(messages));
      used = p;
      break;
    } catch (e) {
      const daily = e instanceof ModelError && e.dailyLimit;
      d.log?.({ provider: p, error: String((e as Error)?.message ?? e).slice(0, 200), daily });
      if (daily) await d.counter.exhaust(p, now);
    }
  }
  if (raw === null) {
    const usage = await d.counter.usage(groqEnabled(env), now);
    return reply({ mode: 'scripted', reason: usage.state === 'daily_limit' ? 'daily_limit' : 'unavailable', usage: usage.state === 'daily_limit' ? usage : { ...usage, state: 'unavailable' } });
  }

  const parsed = parseReply(raw);
  const provider = used ?? undefined;
  if (parsed.kind === 'refusal') return reply({ mode: 'refusal', answer: LINES.notInProfile, cites: ['contact'], usage: gate.usage, provider });
  const check = checkAnswer(parsed.text);
  if (!check.ok) {
    d.log?.({ check: check.why });
    return reply({ mode: 'scripted', reason: 'check_failed', usage: gate.usage });
  }
  const cites = parsed.cites.length ? parsed.cites : guessCites(parsed.text);
  return reply({ mode: 'live', answer: capitalizeFirst(parsed.text), cites, usage: gate.usage, provider });
}
