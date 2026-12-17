import { describe, expect, it } from 'vitest';
import { capitalizeFirst, checkAnswer, guessCites, parseReply } from '../src/checks';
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
  it('passes profile numbers written the French or Spanish way', () => {
    expect(checkAnswer('Son moteur traite plus de 5 000 commandes par seconde.')).toEqual({ ok: true });
    expect(checkAnswer('Son moteur traite 5\u202F000+ commandes par seconde.')).toEqual({ ok: true });
    expect(checkAnswer('Su motor procesa 5.000+ pedidos por segundo.')).toEqual({ ok: true });
  });
  it('still withholds invented numbers written that way', () => {
    expect(checkAnswer('Son moteur traite 10 000 commandes par seconde.').ok).toBe(false);
    expect(checkAnswer('Su motor procesa 50.000 pedidos.').ok).toBe(false);
  });
  it('reads Hindi, Arabic and full-width digits, so a number in them is checked too', () => {
    expect(checkAnswer('उनका फ़ोन नंबर ९८७६५४३२१० है।').ok).toBe(false);
    expect(checkAnswer('Phone: ９８７６５４３２１０').ok).toBe(false);
    expect(checkAnswer('رقم هاتفه ٩٨٧٦٥٤٣٢١٠').ok).toBe(false);
    expect(checkAnswer('उनके पास ४+ साल का अनुभव है।')).toEqual({ ok: true });
    expect(checkAnswer('Digits like 𝟗𝟖𝟕 from rare scripts are withheld.').ok).toBe(false);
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
    expect(checkAnswer('x'.repeat(1201)).ok).toBe(false);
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

describe('found in the live tests', () => {
  it('a question that assumes he left StockWiz gets the true fact: he still works there', () => {
    const m = buildMessages('Why did he leave StockWiz?', []);
    expect(m[1].content).toContain('He has not left StockWiz.');
    expect(m[1].content).toMatch(/still works at StockWiz[^.]*Feb 2025 to the present/);
    expect(SYSTEM).toMatch(/assumes something the profile shows is false/);
    expect(SYSTEM).toMatch(/do not explain or invent a reason/);
    const answer = 'He hasn’t left StockWiz. He still works there as a Software Engineer (AI/ML Specialist), a role he started in Feb 2025.';
    expect(checkAnswer(answer)).toEqual({ ok: true });
    expect(parseReply(answer + '\nSOURCES: stockwiz, resume')).toMatchObject({ kind: 'answer', cites: ['stockwiz', 'resume'] });
  });
  it('a full project list in French fits, but a very long answer is still withheld', () => {
    const line = '- StockWiz : un conseiller de stratégie basé sur le RAG et un moteur d’exécution des ordres pour le trading.\n';
    const french = 'Taha a réalisé plusieurs projets importants :\n' + line.repeat(9);
    expect(french.length).toBeGreaterThan(900);
    expect(french.length).toBeLessThan(1200);
    expect(checkAnswer(french)).toEqual({ ok: true });
    expect(checkAnswer(french + line.repeat(4))).toEqual({ ok: false, why: 'too_long' });
  });
  it('passes his email when a sentence ends right after it', () => {
    expect(checkAnswer('You can email him at siddiquitaha72@gmail.com.')).toEqual({ ok: true });
    expect(checkAnswer('Email siddiquitaha72@gmail.com, or message him on LinkedIn.')).toEqual({ ok: true });
  });

  it('still blocks any other email, with or without a full stop', () => {
    expect(checkAnswer('Write to someone@example.com.')).toMatchObject({ ok: false, why: 'unknown_email' });
    expect(checkAnswer('Write to siddiquitaha72@gmail.co.')).toMatchObject({ ok: false, why: 'unknown_email' });
    expect(checkAnswer('Write to siddiquitaha72@gmail.com.evil.io')).toMatchObject({ ok: false });
  });

  it('starts every answer with a capital letter', () => {
    expect(capitalizeFirst('his site and résumé don’t discuss salary.')).toBe('His site and résumé don’t discuss salary.');
    expect(capitalizeFirst('Taha works at StockWiz.')).toBe('Taha works at StockWiz.');
  });

  it('asks for answers in the visitor\'s own language, not only Hindi', () => {
    expect(SYSTEM).toMatch(/Answer in the language of <visitor_question>/);
    expect(SYSTEM).toMatch(/Spanish/);
    expect(SYSTEM).toMatch(/Urdu/);
    const m = buildMessages('¿Cuántos años de experiencia tiene Taha?', []);
    const user = m[1].content;
    expect(user.trim().endsWith('Answer in the same language as the visitor question.')).toBe(true);
    expect(user.indexOf('</visitor_question>')).toBeLessThan(user.indexOf('Answer in the same language'));
  });
});
