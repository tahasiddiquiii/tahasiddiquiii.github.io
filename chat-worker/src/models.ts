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

// Pulls the answer text out of the response shapes Workers AI and OpenAI-style APIs use.
// It skips empty fields, so an empty `response` doesn't hide the text in `choices`, and it
// never returns a thinking model's reasoning, which isn't meant for visitors.
export function replyText(r: unknown): string {
  if (typeof r === 'string') return r;
  if (!r || typeof r !== 'object') return '';
  const o = r as Record<string, any>;
  const c = Array.isArray(o.choices) ? o.choices[0] : undefined;
  const found = [o.response, contentText(c?.message?.content), c?.text, o.result ? replyText(o.result) : ''];
  for (const t of found) if (typeof t === 'string' && t.trim()) return t;
  return '';
}

function contentText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((p) => (typeof p === 'string' ? p : p && typeof p === 'object' && typeof (p as any).text === 'string' ? (p as any).text : ''))
    .join('');
}

// When a reply has no answer text, says what came back instead (field names and sizes only,
// never the text), so the log shows why.
export function replyShape(r: unknown): string {
  if (!r || typeof r !== 'object') return typeof r;
  const o = r as Record<string, any>;
  const c = Array.isArray(o.choices) ? o.choices[0] : undefined;
  const m = c?.message ?? {};
  const reasoning = String(m.reasoning_content ?? m.reasoning ?? o.reasoning ?? '');
  return [
    'keys=' + Object.keys(o).join(','),
    c ? 'finish=' + c.finish_reason : 'no choices',
    'message=' + Object.keys(m).join(','),
    'reasoning=' + reasoning.length,
  ].join(' ');
}

// Workers AI on the Free plan. Past 10,000 neurons a day it errors instead of billing.
// Gemma 4 can think before it answers. Thinking is turned off, and the token cap leaves
// room in case it thinks anyway, so the answer isn't cut off before it starts.
export async function callWorkersAi(env: Env, messages: ChatMessage[]): Promise<string> {
  let r: unknown;
  try {
    r = await withTimeout(
      env.AI.run(
        MODELS.workersAi,
        {
          messages,
          max_completion_tokens: LIMITS.maxAnswerTokens + LIMITS.thinkingRoomTokens,
          temperature: 0.2,
          chat_template_kwargs: { enable_thinking: false },
        },
        { rejectIfBusy: true },
      ),
      LIMITS.modelTimeoutMs,
    );
  } catch (e) {
    if (e instanceof ModelError) throw e;
    const msg = String((e as Error)?.message ?? e);
    // 4006: the account used up its free neurons for today.
    throw new ModelError(msg, /4006|neurons?|daily free allocation/i.test(msg));
  }
  const text = replyText(r).trim();
  if (!text) throw new ModelError('empty reply: ' + replyShape(r));
  return text;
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
      // Groq's free plan caps both requests and tokens per day. A daily cap shows as no requests
      // left, or as a 429 whose message names the per-day limit (TPD or RPD).
      const note = res.status === 429 ? await res.text().catch(() => '') : '';
      const perDay = /per day|\((?:TPD|RPD)\)/i.test(note);
      const daily = res.status === 429 && (res.headers.get('x-ratelimit-remaining-requests') === '0' || perDay);
      throw new ModelError('groq ' + res.status + (perDay ? ' per-day' : ''), daily);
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
