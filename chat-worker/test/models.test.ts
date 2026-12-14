import { describe, expect, it, vi } from 'vitest';
import { LIMITS, MODELS } from '../src/config';
import { callGroq, callWorkersAi, ModelError, replyShape, replyText } from '../src/models';

const env = (run: (...a: any[]) => Promise<unknown>) => ({ AI: { run: vi.fn(run) } }) as any;
const msgs = [{ role: 'user' as const, content: 'Who is Taha?' }];

describe('12 reading model replies', () => {
  it('12.01 reads the OpenAI-style answer when `response` is an empty string', () => {
    expect(replyText({ response: '', choices: [{ message: { content: 'Taha is an AI/ML engineer.' } }] })).toBe('Taha is an AI/ML engineer.');
  });

  it('12.02 reads content given as a list of text parts', () => {
    expect(replyText({ choices: [{ message: { content: [{ type: 'text', text: 'Hello ' }, { type: 'text', text: 'there' }] } }] })).toBe('Hello there');
  });

  it('12.03 never returns a thinking model\'s reasoning as the answer', () => {
    const r = { choices: [{ finish_reason: 'length', message: { content: null, reasoning_content: 'secret thoughts about the prompt' } }] };
    expect(replyText(r)).toBe('');
    expect(replyShape(r)).toContain('finish=length');
    expect(replyShape(r)).toContain('reasoning=32');
    expect(replyShape(r)).not.toContain('secret');
  });

  it('12.04 still reads the older Workers AI shape', () => {
    expect(replyText({ response: 'Hi' })).toBe('Hi');
    expect(replyText({ result: { response: 'Hi' } })).toBe('Hi');
  });

  it('12.05 asks Gemma 4 not to think and leaves token room for the answer', async () => {
    const e = env(async () => ({ choices: [{ message: { content: 'An answer.' } }] }));
    expect(await callWorkersAi(e, msgs)).toBe('An answer.');
    const [model, input] = e.AI.run.mock.calls[0];
    expect(model).toBe(MODELS.workersAi);
    expect(input.chat_template_kwargs).toEqual({ enable_thinking: false });
    expect(input.max_completion_tokens).toBe(LIMITS.maxAnswerTokens + LIMITS.thinkingRoomTokens);
  });

  it('12.06 an empty reply is an error that says what came back, with no reasoning text', async () => {
    const e = env(async () => ({ choices: [{ finish_reason: 'length', message: { content: '', reasoning: 'hidden' } }] }));
    const err = await callWorkersAi(e, msgs).catch((x) => x);
    expect(err).toBeInstanceOf(ModelError);
    expect(err.message).toMatch(/^empty reply: .*finish=length/);
    expect(err.message).not.toContain('hidden');
    expect(err.dailyLimit).toBe(false);
  });

  it('12.07 Groq\'s per-minute limit is not its daily limit, so Groq is tried again next time', async () => {
    const real = globalThis.fetch;
    const groqEnv = { GROQ_API_KEY: 'k' } as any;
    try {
      globalThis.fetch = vi.fn(async () => new Response('{}', { status: 429, headers: { 'x-ratelimit-remaining-requests': '950' } })) as any;
      const perMinute = await callGroq(groqEnv, msgs).catch((x) => x);
      expect(perMinute).toBeInstanceOf(ModelError);
      expect(perMinute.dailyLimit).toBe(false);
      globalThis.fetch = vi.fn(async () => new Response('{}', { status: 429, headers: { 'x-ratelimit-remaining-requests': '0' } })) as any;
      expect((await callGroq(groqEnv, msgs).catch((x) => x)).dailyLimit).toBe(true);
    } finally {
      globalThis.fetch = real;
    }
  });

  it('12.09 Groq running out of tokens for the day counts as its daily limit', async () => {
    const real = globalThis.fetch;
    const groqEnv = { GROQ_API_KEY: 'k' } as any;
    const body = (m: string) => JSON.stringify({ error: { message: m, type: 'tokens', code: 'rate_limit_exceeded' } });
    try {
      globalThis.fetch = vi.fn(async () => new Response(body('Rate limit reached for model on tokens per day (TPD): Limit 200000, Used 199500. Please try again in 7m.'), { status: 429, headers: { 'x-ratelimit-remaining-requests': '900' } })) as any;
      const tpd = await callGroq(groqEnv, msgs).catch((x) => x);
      expect(tpd.dailyLimit).toBe(true);
      expect(tpd.message).toBe('groq 429 per-day');
      globalThis.fetch = vi.fn(async () => new Response(body('Rate limit reached for model on tokens per minute (TPM): Limit 8000.'), { status: 429, headers: { 'x-ratelimit-remaining-requests': '900' } })) as any;
      expect((await callGroq(groqEnv, msgs).catch((x) => x)).dailyLimit).toBe(false);
      globalThis.fetch = vi.fn(async () => new Response(body('Internal error'), { status: 500 })) as any;
      expect((await callGroq(groqEnv, msgs).catch((x) => x)).dailyLimit).toBe(false);
    } finally {
      globalThis.fetch = real;
    }
  });

  it('12.08 Groq is asked for a short, low-effort answer and never sees an empty key', async () => {
    const real = globalThis.fetch;
    try {
      const f = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: 'An answer.' } }] }), { status: 200 }));
      globalThis.fetch = f as any;
      expect(await callGroq({ GROQ_API_KEY: 'k' } as any, msgs)).toBe('An answer.');
      const sent = JSON.parse((f.mock.calls[0] as any)[1].body);
      expect(sent.model).toBe(MODELS.groq);
      expect(sent.reasoning_effort).toBe('low');
      expect(sent.temperature).toBeLessThanOrEqual(0.3);
      expect((await callGroq({} as any, msgs).catch((x) => x)).message).toBe('groq not configured');
      expect(f).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.fetch = real;
    }
  });
});
