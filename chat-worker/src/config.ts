// Every limit in one place. All of these keep the bot on free tiers.
export const LIMITS = {
  maxQuestionChars: 300,
  maxHistoryTurns: 2,
  maxHistoryChars: 600,
  perIpPerMinute: 30, // TEMP for the live test, back to 5 after
  perIpPerDay: 220, // TEMP for the live test, back to 20 after
  // Workers AI Free: 10,000 neurons a day. About 41 neurons per answer, so 220 leaves headroom.
  workersAiPerDay: 220,
  // Groq free plan for openai/gpt-oss-20b allows 1,000 requests a day; stay well under it.
  groqPerDay: 800,
  modelTimeoutMs: 12000, // Workers AI sometimes takes 8 to 9 seconds
  maxAnswerTokens: 300,
  thinkingRoomTokens: 500, // headroom if Gemma 4 thinks before answering
  maxAnswerChars: 1200, // a full answer in French or Spanish runs about a quarter longer than in English
  sessionTtlSec: 30 * 60,
  fewLeftPercent: 15,
} as const;

export const MODELS = {
  workersAi: '@cf/google/gemma-4-26b-a4b-it',
  groq: 'openai/gpt-oss-20b',
} as const;

export const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
export const TURNSTILE_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

// The fixed lines the bot uses instead of asking a model.
export const LINES = {
  notInProfile: 'I can only answer questions about Taha’s work, skills and experience, from his site and résumé. Try one of the suggestions below, or email him.',
  blocked: 'I can only answer questions about Taha’s work, skills and experience. Try one of the suggestions below.',
} as const;
