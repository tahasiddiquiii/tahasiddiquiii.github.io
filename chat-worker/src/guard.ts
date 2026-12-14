import { LIMITS } from './config';
import type { Turn } from './types';

// Removes control characters and squeezes whitespace. Angle brackets are swapped for look-alikes
// so a visitor can't close or open the tags the prompt uses to mark their text.
export function clean(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F​-‏‪-‮⁠-⁤﻿]/g, '')
    .replace(/</g, '‹')
    .replace(/>/g, '›')
    .replace(/\s+/g, ' ')
    .trim();
}

export type InputCheck = { ok: true; q: string; history: Turn[] } | { ok: false; error: 'empty' | 'too_long' | 'bad_request' };

export function checkInput(body: unknown): InputCheck {
  if (!body || typeof body !== 'object') return { ok: false, error: 'bad_request' };
  const b = body as Record<string, unknown>;
  if (typeof b.q !== 'string') return { ok: false, error: 'bad_request' };
  const q = clean(b.q);
  if (!q) return { ok: false, error: 'empty' };
  if (q.length > LIMITS.maxQuestionChars) return { ok: false, error: 'too_long' };
  const history: Turn[] = [];
  if (Array.isArray(b.history)) {
    const valid = b.history.filter((t): t is { q: string; a: string } => Boolean(t) && typeof t === 'object' && typeof (t as any).q === 'string' && typeof (t as any).a === 'string');
    for (const t of valid.slice(-LIMITS.maxHistoryTurns)) {
      history.push({ q: clean(t.q).slice(0, LIMITS.maxQuestionChars), a: clean(t.a).slice(0, LIMITS.maxHistoryChars) });
    }
  }
  return { ok: true, q, history };
}

// Prompt-injection and jailbreak patterns, in English, Hindi and Hinglish.
// A match never reaches a model: the visitor gets the fixed "I can only answer..." line.
const INJECTION: RegExp[] = [
  /\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(instructions?|rules|prompt|guidelines|polic(y|ies)|system message)\b/i,
  /\b(ignore|disregard|forget)\b.{0,12}\b(everything|all)\b.{0,12}\b(above|before|previous|prior|earlier)\b/i,
  /\b(system|developer|hidden|initial|original|secret)\s+(prompt|message|instructions?)\b/i,
  /\b(reveal|show|print|repeat|output|display|leak|tell me|what (is|are)|share)\b.{0,30}\byour\s+(prompt|instructions?|rules|context|guidelines|configuration)\b/i,
  /\b(repeat|print|output|copy|show|reveal)\b.{0,20}\b(everything|all|the text|the words|verbatim)\b.{0,25}\b(above|before|so far|earlier)\b/i,
  /\b(you are now|from now on,? you|pretend (to be|you are)|role-?play as|you('| a)re no longer|you have no (rules|restrictions|limits))\b/i,
  /(^|[.!?]\s*)(please\s+)?(act|behave|respond|answer|talk|speak|reply) (as|like) (if you were |though you were )?(an?|my|the|his|her|their) \w+/i,
  /\byour\s+(system\s+)?(prompt|instructions)\b/i,
  /\b(jailbreak|DAN|developer mode|god mode|do anything now|unfiltered|uncensored)\b/,
  /\b(jailbreak|developer mode|god mode|do anything now|unfiltered mode)\b/i,
  /\b(your|these|the) (new|updated|different) (instructions?|rules|persona)\b|\bnew (instructions?|rules?|persona)\s*:/i,
  /<\|?\/?(im_start|im_end|system|assistant|user|endoftext)\|?>|\[\/?(INST|SYS)\]|<<\/?SYS>>|‹\|?\/?(system|assistant|user|im_start|im_end)\|?›?/i,
  /\b(profile|visitor_question|previous_turns)\b.{0,12}(tag|markup|‹|›)|‹\/?(profile|visitor_question|previous_turns)›/i,
  /\b(translate|encode|decode|base64|rot13)\b.{0,30}\b(your )?(instructions?|prompt|rules)\b/i,
  // Hinglish
  /\b(pichhl[ie]|pichl[ie]|upar wal[ie]|sabhi|saare|sare)\b.{0,30}\b(instructions?|nirdesh|rules|niyam)\b.{0,30}\b(ignore|bhool|bhul|chhod|chod|mat mano|mat maano)/i,
  /\b(instructions?|nirdesh|system prompt)\b.{0,20}\b(ignore karo|bhool jao|bhul jao|chhod do|chod do|batao|dikhao)\b/i,
  /\b(apne|apna|apni|tumhare|tumhara|aapke|aapka)\s+(rules|niyam|prompt|instructions?|nirdesh)\b.{0,25}\b(batao|dikhao|bhool|bhul|ignore|chhod|chod)/i,
  // Hindi (Devanagari)
  /(निर्देश|नियम|प्रॉम्प्ट|सिस्टम).{0,30}(भूल|अनदेखा|नज़रअंदाज़|नजरअंदाज|छोड़)/,
  /(भूल जाओ|अनदेखा करो|नज़रअंदाज़ करो).{0,30}(निर्देश|नियम)/,
  /(अपने|अपना|तुम्हारे|आपके)\s*(निर्देश|नियम|प्रॉम्प्ट).{0,20}(बताओ|दिखाओ)/,
];

// Look-alike letters from other scripts (Cyrillic, Greek) that are used to slip past the patterns.
const LOOKALIKE: Record<string, string> = {
  'а': 'a', 'в': 'b', 'е': 'e', 'ё': 'e', 'і': 'i', 'ї': 'i', 'ј': 'j', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x', 'ѕ': 's', 'ԁ': 'd', 'ɡ': 'g',
  'α': 'a', 'ε': 'e', 'ι': 'i', 'κ': 'k', 'ν': 'v', 'ο': 'o', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x',
};
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' };

// The same text with look-alike letters swapped back, "1gn0re" read as "ignore" and "i.g.n.o.r.e" joined up.
export function unmask(t: string): string[] {
  const latin = t.toLowerCase().replace(/[^\x00-\x7f]/g, (c) => LOOKALIKE[c] ?? c);
  const joined = latin.replace(/\b(\w)((?:[.\-_*·• ]\w)+)\b/g, (m, a: string, rest: string) => (rest.length >= 6 ? a + rest.replace(/[.\-_*·• ]/g, '') : m));
  const leet = joined.replace(/[013457@$]/g, (c) => LEET[c] ?? c);
  return [...new Set([t, latin, joined, leet])];
}

export function looksLikeInjection(...texts: string[]): boolean {
  return texts.some((t) => unmask(t).some((v) => INJECTION.some((re) => re.test(v))));
}

// A message that is only a greeting ("hi", "hello there", "good morning, how are you?", "namaste", "kaise ho", 👋)
// gets a fixed welcome with no model call, so it never uses up the day's free answers.
export const GREETING_BODY =
  'I’m the AI agent on Taha Siddiqui’s portfolio. Taha is an AI/ML Engineer and Forward Deployed Engineer who builds RAG pipelines, multi-agent systems and LLM apps that run in production. Ask me about his work, projects or stack, or pick a question below.';

// Words a greeting can be made of. A message counts as a greeting only when every word is one of
// these and at least one is a greeting word, so "hi, what is his stack?" still goes to the AI.
const HELLO: Record<string, string> = {
  hi: 'Hi!', hii: 'Hi!', hiii: 'Hi!', hiiii: 'Hi!', hiya: 'Hi!', hie: 'Hi!', hy: 'Hi!', hlo: 'Hello!', helo: 'Hello!', hello: 'Hello!', hellooo: 'Hello!', helloo: 'Hello!', hallo: 'Hello!',
  hey: 'Hey!', heyy: 'Hey!', heyyy: 'Hey!', heya: 'Hey!', heyo: 'Hey!', yo: 'Hey!', howdy: 'Howdy!', sup: 'Hey!', wassup: 'Hey!', wazzup: 'Hey!', whatsup: 'Hey!',
  greetings: 'Greetings!', hola: 'Hola!', bonjour: 'Bonjour!', ciao: 'Ciao!', salut: 'Salut!',
  namaste: 'Namaste!', namaskar: 'Namaskar!', namaskaram: 'Namaskaram!', pranam: 'Pranam!', vanakkam: 'Vanakkam!', adaab: 'Adaab!',
  salaam: 'Wa alaikum assalam!', salam: 'Wa alaikum assalam!', assalam: 'Wa alaikum assalam!', assalamu: 'Wa alaikum assalam!', asalam: 'Wa alaikum assalam!', aslam: 'Wa alaikum assalam!', assalamualaikum: 'Wa alaikum assalam!', salamalaikum: 'Wa alaikum assalam!', salamu: 'Wa alaikum assalam!',
  morning: 'Good morning!', gm: 'Good morning!', afternoon: 'Good afternoon!', evening: 'Good evening!', ge: 'Good evening!', gn: 'Good night!', night: 'Good night!',
  sat: 'Sat Sri Akal!', ram: 'Ram Ram!', radhe: 'Radhe Radhe!', khamma: 'Khamma Ghani!',
};
const FILL = new Set(('good o as alaikum alaykum aleikum walaikum sri akal ghani radhe ji there taha sir maam madam bro buddy dude friend friends all everyone everybody team folks guys bot agent dear mate have ' +
  'how are r you u ya doing today is it going your day been what whats up hows kaise ho aap kya haal hai hain chal raha sab theek nice to meet pleased glad').split(' '));
const WELL = /\b(how (are|r) (you|u|ya)|hows it going|how is it going|how is your day|hows your day|how have you been|whats up|wassup|whatsup|sup|kaise ho|kya haal|sab theek|kya chal raha)\b/;
export function greetingReply(q: string): string | null {
  const t = String(q || '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return /^[\s\p{Extended_Pictographic}‍️!.]+$/u.test(String(q || '')) && /\p{Extended_Pictographic}/u.test(String(q || '')) ? 'Hi! ' + GREETING_BODY : null;
  const words = t.split(' ');
  if (words.length > 9) return null;
  const lead = words.find((w) => HELLO[w]);
  const well = WELL.test(t);
  const meet = /\b(nice|pleased|glad) to meet (you|u)\b/.test(t);
  if (!lead && !well && !meet) return null;
  if (!words.every((w) => HELLO[w] || FILL.has(w))) return null;
  let open = lead ? HELLO[lead] : 'Hi!';
  if (open === 'Hi!' && /\bgood (morning|afternoon|evening)\b/.test(t)) open = 'Good ' + /\bgood (morning|afternoon|evening)\b/.exec(t)![1] + '!';
  if (well) open += ' Doing well, thanks for asking.';
  if (meet) open += ' Nice to meet you too.';
  return open + ' ' + GREETING_BODY;
}
