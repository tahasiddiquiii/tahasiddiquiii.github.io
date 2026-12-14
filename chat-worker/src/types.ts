export interface Env {
  AI: { run(model: string, input: unknown, options?: unknown): Promise<unknown> };
  COUNTER: DurableObjectNamespace;
  ALLOWED_ORIGINS: string; // comma separated
  TURNSTILE_SECRET?: string;
  SESSION_SECRET?: string;
  GROQ_API_KEY?: string;
  EVAL_TOKEN?: string;
}

export type UsageState = 'live' | 'few_left' | 'daily_limit' | 'busy' | 'unavailable';
export interface Usage { state: UsageState; percentLeft: number; retryAfterSec?: number }

export type Reason = 'rate_limit' | 'ip_daily' | 'daily_limit' | 'unavailable' | 'check_failed';

// Which model wrote the answer, so the page can show it. A greeting or a blocked question has none.
export type Provider = 'workers_ai' | 'groq';
// The model a visitor picks in the dropdown. 'auto' means the best free model that has answers left.
export type ModelChoice = 'auto' | Provider;
// Which models this Worker can use right now (Groq only when its key is set).
export interface Models { workers_ai: boolean; groq: boolean }

export type ChatResult =
  | { mode: 'live'; answer: string; cites: string[]; usage: Usage; provider?: Provider }
  | { mode: 'refusal'; answer: string; cites: string[]; usage: Usage; provider?: Provider }
  | { mode: 'scripted'; reason: Reason; usage: Usage };

export interface Turn { q: string; a: string }

// What the rate counter decides for one question.
export type Gate =
  | { ok: true; provider: Provider; backup?: Provider; usage: Usage }
  | { ok: false; reason: Exclude<Reason, 'unavailable' | 'check_failed'>; usage: Usage };

export interface CounterApi {
  // Reserve one answer for this visitor. Picks the visitor's chosen model if it has answers left,
  // otherwise Workers AI first, then Groq, then says no. backup is the other model, if it has answers left.
  take(ipHash: string, groqEnabled: boolean, nowMs: number, prefer?: ModelChoice): Promise<Gate>;
  // Mark a provider as spent for today (for example Workers AI said its neurons ran out).
  exhaust(provider: 'workers_ai' | 'groq', nowMs: number): Promise<void>;
  usage(groqEnabled: boolean, nowMs: number): Promise<Usage>;
}
