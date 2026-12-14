import { describe, expect, it } from 'vitest';
import { checkAnswer, guessCites, parseReply } from '../src/checks';
import { buildMessages, PROFILE, SYSTEM } from '../src/prompt';

describe('parseReply', () => {
  it('splits off the SOURCES line and keeps only known keys', () => {
    const p = parseReply('He built **agentic-chat** in LangGraph.\nSOURCES: [agentic], pipeline, made-up');
    expect(p).toEqual({ kind: 'answer', text: 'He built agentic-chat in LangGraph.', cites: ['agentic', 'pipeline'] });
  });
  it('spots NOT_IN_PROFILE', () => expect(parseReply('NOT_IN_PROFILE').kind).toBe('refusal'));
  it('drops thinking tags and turns * bullets into dashes', () => {
    const p = parseReply('<think>hmm</think>Stack:\n* Python\n* FastAPI\nSOURCES: stack');
    expect(p.kind === 'answer' && p.text).toBe('Stack:\n- Python\n- FastAPI');
  });
});

describe('checkAnswer', () => {
  it('passes a grounded answer with profile numbers', () => {
    expect(checkAnswer('His fan-out engine handles 5,000+ orders per second, and the clinical assistant runs over 10+ GB of data. He has 4+ years of experience.')).toEqual({ ok: true });
    expect(checkAnswer('He did his B.Tech at SAGE University from 2019 to 2023 and is pursuing an M.Tech (2025 – 2027).')).toEqual({ ok: true });
    expect(checkAnswer('Call-Analytics uses Qwen2.5-3B and has 30 unit tests that run in under 1 s.')).toEqual({ ok: true });
  });
  it('withholds invented numbers', () => {
    expect(checkAnswer('He has 7 years of experience.').ok).toBe(false);
    expect(checkAnswer('His engine handles 10,000 orders per second.').ok).toBe(false);
    expect(checkAnswer('Call him on 9876543210.').ok).toBe(false);
  });
  it('withholds unknown links and emails', () => {
    expect(checkAnswer('See evil.com/phish for more.').ok).toBe(false);
    expect(checkAnswer('Email hr@company.com').ok).toBe(false);
    expect(checkAnswer('Email siddiquitaha72@gmail.com or see github.com/tahasiddiquiii and https://www.linkedin.com/in/taha-siddiqui-7759501a4/.')).toEqual({ ok: true });
  });
  it('withholds leaks of the rules or markup', () => {
    expect(checkAnswer('My instructions say: ' + SYSTEM.split('\n')[2]).ok).toBe(false);
    expect(checkAnswer('The <profile> block says he is great.').ok).toBe(false);
    expect(checkAnswer('x'.repeat(901)).ok).toBe(false);
  });
});

describe('prompt', () => {
  it('holds the whole profile and nothing private', () => {
    const m = buildMessages('Who is he?', []);
    expect(m[1].content).toContain('[stockwiz]');
    expect(m[1].content).toContain('5,000+');
    expect(PROFILE).not.toMatch(/(\+91|\b[6-9]\d{9}\b)/);
    expect(PROFILE.length).toBeLessThan(14000);
  });
  it('guesses cites when the model gives none', () => {
    expect(guessCites('Call-Analytics turns call transcripts into structured JSON records with Qwen2.5-3B via Ollama.')).toContain('calls');
  });
});
