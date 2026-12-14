import { describe, expect, it, vi } from 'vitest';
import { LIMITS, MODELS } from '../src/config';
import { callWorkersAi, ModelError, replyShape, replyText } from '../src/models';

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
});
