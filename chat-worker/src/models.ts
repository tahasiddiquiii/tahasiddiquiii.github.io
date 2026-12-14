import { GROQ_URL, LIMITS, MODELS } from './config';
import type { ChatMessage } from './prompt';
import type { Env } from './types';

export class ModelError extends Error {
  constructor(message: string, readonly dailyLimit = false) {
    super(message);
  }
}

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([
    p.finally(() => clearTimeout(t)),
    new Promise<T>((_, reject) => { t = setTimeout(() => reject(new ModelError('timeout')), ms); }),
  ]);
}

// Pulls the text out of the response shapes Workers AI and OpenAI-style APIs use.
export function replyText(r: unknown): string {
  if (typeof r === 'string') return r;
  if (r && typeof r === 'object') {
    const o = r as Record<string, any>;
    if (typeof o.response === 'string') return o.response;
    const c = o.choices?.[0];
    if (typeof c?.message?.content === 'string') return c.message.content;
    if (typeof c?.text === 'string') return c.text;
    if (o.result) return replyText(o.result);
  }
  return '';
}

// Workers AI on the Free plan. Past 10,000 neurons a day it errors instead of billing.
export async function callWorkersAi(env: Env, messages: ChatMessage[]): Promise<string> {
  try {
    const r = await withTimeout(
      env.AI.run(
        MODELS.workersAi,
        { messages, max_completion_tokens: LIMITS.maxAnswerTokens, temperature: 0.2 },
        { rejectIfBusy: true },
      ),
      LIMITS.modelTimeoutMs,
    );
    const text = replyText(r).trim();
    if (!text) throw new ModelError('empty reply');
    return text;
  } catch (e) {
    if (e instanceof ModelError) throw e;
    const msg = String((e as Error)?.message ?? e);
    // 4006: the account used up its free neurons for today.
    throw new ModelError(msg, /4006|neurons?|daily free allocation/i.test(msg));
  }
}

// Groq's free plan, used when Workers AI is busy, failing or out for the day.
export async function callGroq(env: Env, messages: ChatMessage[]): Promise<string> {
  if (!env.GROQ_API_KEY) throw new ModelError('groq not configured');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), LIMITS.modelTimeoutMs);
  try {
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { authorization: 'Bearer ' + env.GROQ_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODELS.groq,
        messages,
        temperature: 0.2,
        max_completion_tokens: LIMITS.maxAnswerTokens + 300, // room for its short reasoning
        reasoning_effort: 'low',
      }),
    });
    if (!res.ok) {
      const daily = res.status === 429 && res.headers.get('x-ratelimit-remaining-requests') === '0';
      throw new ModelError('groq ' + res.status, daily);
    }
    const text = replyText(await res.json()).trim();
    if (!text) throw new ModelError('empty reply');
    return text;
  } catch (e) {
    if (e instanceof ModelError) throw e;
    throw new ModelError(String((e as Error)?.message ?? e));
  } finally {
    clearTimeout(t);
  }
}
