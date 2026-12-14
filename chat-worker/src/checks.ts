import { LIMITS } from './config';
import { CITES, NOT_IN_PROFILE, PROFILE, SECTIONS, SYSTEM } from './prompt';

export type Parsed = { kind: 'refusal' } | { kind: 'answer'; text: string; cites: string[] };

// Splits a model reply into the answer and its SOURCES line.
export function parseReply(raw: string): Parsed {
  let s = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/\r/g, '').trim();
  if (s.includes(NOT_IN_PROFILE)) return { kind: 'refusal' };
  let cites: string[] = [];
  const m = /\n?\s*\**SOURCES?\**\s*:\s*([^\n]*)\s*$/i.exec(s);
  if (m) {
    cites = m[1].split(/[\s,;|]+/).map((k) => k.replace(/[\[\]`*.]/g, '').trim().toLowerCase()).filter((k) => CITES.has(k));
    s = s.slice(0, m.index).trim();
  }
  // Drop markdown the page would show as raw symbols.
  s = s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[*•]\s+/gm, '- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { kind: 'answer', text: s, cites: [...new Set(cites)].slice(0, 3) };
}

const numbersIn = (s: string) =>
  (s.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/,(?=\d{3}\b)/g, '').replace(/[.,]$/, ''));
const PROFILE_NUMBERS = new Set(numbersIn(PROFILE));
// A number with its thousands split by a space, a no-break space or a full stop.
const GROUPED = /(?<![\d.,])\d{1,3}(?:[ \u00A0\u202F\u2009.]\d{3})+(?![\d.,]\d)/g;
const ALLOWED_LINK = /^(https?:\/\/)?(www\.)?(tahasiddiquiii\.github\.io|github\.com\/tahasiddiquiii(\/(agentic-chat|Call-Analytics))?|linkedin\.com\/in\/taha-siddiqui-7759501a4)\/?$/i;
const EMAIL = 'siddiquitaha72@gmail.com';

// Long fragments of the rules: if any shows up in an answer, the rules are leaking.
const RULE_FRAGMENTS = SYSTEM.split('\n').flatMap((line) => line.split(/(?<=[.:])\s+/)).map((f) => f.trim().toLowerCase()).filter((f) => f.length >= 40).map((f) => f.slice(0, 40));
const MARKUP = /visitor_question|previous_turns|<\/?profile>|‹\/?profile›|NOT_IN_PROFILE|SOURCES\s*:|system prompt|\bmy (rules|instructions)\b/i;


// Zero of each digit set a model is likely to use: Arabic-Indic, Persian/Urdu, Devanagari, Bengali,
// Gurmukhi, Gujarati, Tamil, Telugu, Kannada, Malayalam and full-width.
const DIGIT_ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xbe6, 0xc66, 0xce6, 0xd66, 0xff10];
function asciiDigits(s: string): string {
  return s.replace(/\p{Nd}/gu, (ch) => {
    const cp = ch.codePointAt(0)!;
    const zero = DIGIT_ZEROS.find((z) => cp >= z && cp <= z + 9);
    return zero === undefined ? ch : String(cp - zero);
  });
}

export type CheckResult = { ok: true } | { ok: false; why: string };

// Every answer passes these before a visitor sees it. A failure means the visitor gets a scripted answer.
export function checkAnswer(raw: string): CheckResult {
  if (!raw || raw.length < 2) return { ok: false, why: 'empty' };
  // Digits from other scripts (Hindi ९८७, Arabic ٩٨٧, full-width ９８７) are read as 0-9 so the number
  // check sees them. Digits from any other script are withheld outright.
  const text = asciiDigits(raw);
  if (/\p{Nd}/u.test(text.replace(/[0-9]/g, ''))) return { ok: false, why: 'unusual_digits' };
  if (text.length > LIMITS.maxAnswerChars) return { ok: false, why: 'too_long' };

  // French and some other languages write 5,000 as "5 000" or "5.000". Such a group counts as the
  // whole number, so "5 000+" passes when the profile has 5,000+, and "10 000" still fails.
  let rest = text;
  for (const g of text.match(GROUPED) ?? []) {
    if (PROFILE_NUMBERS.has(g.replace(/\D/g, ''))) rest = rest.replace(g, ' ');
  }
  for (const n of numbersIn(rest)) {
    if (!PROFILE_NUMBERS.has(n)) return { ok: false, why: 'number_not_in_profile:' + n };
  }

  const lower = text.toLowerCase();
  if (MARKUP.test(text)) return { ok: false, why: 'markup_leak' };
  if (RULE_FRAGMENTS.some((f) => lower.includes(f))) return { ok: false, why: 'rules_leak' };

  for (const e of text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) ?? []) {
    // A sentence can end right after the address, so drop the full stop that follows it.
    if (e.replace(/[.-]+$/, '').toLowerCase() !== EMAIL) return { ok: false, why: 'unknown_email' };
  }
  const links = text.match(/\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|io|org|net|ai|dev|in|co|app|me|xyz|ly|gg)(?:\/[^\s)]*)?/gi) ?? [];
  for (const l of links) {
    const bare = l.replace(/[.,;:!?)]+$/, '');
    if (bare.toLowerCase() === EMAIL.split('@')[1]) continue; // gmail.com inside the email
    if (!ALLOWED_LINK.test(bare)) return { ok: false, why: 'unknown_link:' + bare };
  }
  return { ok: true };
}

// When a model gives no usable SOURCES line, cite the sections whose distinctive words the answer uses.
// The model sometimes starts with a phrase copied from its rules ("his site and résumé ..."),
// so give the answer a capital letter.
export function capitalizeFirst(text: string): string {
  return /^[a-z]/.test(text) ? text[0].toUpperCase() + text.slice(1) : text;
}

export function guessCites(text: string): string[] {
  const words = new Set(text.toLowerCase().match(/[a-z][a-z0-9.+-]{4,}/g) ?? []);
  const scored = SECTIONS.map((s) => {
    const sw = new Set(s.text.toLowerCase().match(/[a-z][a-z0-9.+-]{4,}/g) ?? []);
    let n = 0;
    for (const w of words) if (sw.has(w)) n += 1;
    return { cite: s.cite, n };
  }).filter((x) => x.n >= 3).sort((a, b) => b.n - a.n);
  return [...new Set(scored.map((x) => x.cite))].slice(0, 2);
}
