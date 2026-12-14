import { LIMITS } from './config';
import type { Gate, ModelChoice, Provider, Usage } from './types';

// Storage the counter needs; a Durable Object's storage and a Map both fit.
export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
  deleteAll(): Promise<void>;
}

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10); // UTC day, resets 5:30 AM IST
const minuteOf = (ms: number) => Math.floor(ms / 60000);
const secondsToUtcMidnight = (ms: number) => {
  const d = new Date(ms);
  return Math.ceil((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - ms) / 1000);
};

// Pure counting logic, kept apart from the Durable Object so it can be tested.
export class Limits {
  constructor(private store: Store) {}

  private async roll(now: number) {
    const day = dayOf(now);
    if ((await this.store.get<string>('day')) !== day) {
      await this.store.deleteAll(); // a new UTC day: forget yesterday's counts and visitors
      await this.store.put('day', day);
    }
  }

  private async counts() {
    return {
      wai: (await this.store.get<number>('wai')) ?? 0,
      groq: (await this.store.get<number>('groq')) ?? 0,
    };
  }

  private toUsage(wai: number, groq: number, groqEnabled: boolean, now: number): Usage {
    const total = LIMITS.workersAiPerDay + (groqEnabled ? LIMITS.groqPerDay : 0);
    const used = Math.min(wai, LIMITS.workersAiPerDay) + (groqEnabled ? Math.min(groq, LIMITS.groqPerDay) : 0);
    const percentLeft = Math.max(0, Math.round(((total - used) / total) * 100));
    if (used >= total) return { state: 'daily_limit', percentLeft: 0, retryAfterSec: secondsToUtcMidnight(now) };
    return { state: percentLeft < LIMITS.fewLeftPercent ? 'few_left' : 'live', percentLeft };
  }

  async usage(groqEnabled: boolean, now: number): Promise<Usage> {
    await this.roll(now);
    const { wai, groq } = await this.counts();
    return this.toUsage(wai, groq, groqEnabled, now);
  }

  async exhaust(provider: 'workers_ai' | 'groq', now: number) {
    await this.roll(now);
    await this.store.put(provider === 'workers_ai' ? 'wai' : 'groq', provider === 'workers_ai' ? LIMITS.workersAiPerDay : LIMITS.groqPerDay);
  }

  async take(ipHash: string, groqEnabled: boolean, now: number, prefer: ModelChoice = 'auto'): Promise<Gate> {
    await this.roll(now);
    const { wai, groq } = await this.counts();
    const usage = this.toUsage(wai, groq, groqEnabled, now);

    // Per-visitor limits first, so one visitor can't use up the day for everyone.
    if (ipHash) {
      const m = (await this.store.get<{ minute: number; n: number }>('ipm:' + ipHash)) ?? { minute: 0, n: 0 };
      const minute = minuteOf(now);
      const perMin = m.minute === minute ? m.n : 0;
      if (perMin >= LIMITS.perIpPerMinute) {
        return { ok: false, reason: 'rate_limit', usage: { ...usage, state: 'busy', retryAfterSec: 60 - Math.floor((now % 60000) / 1000) } };
      }
      const perDay = (await this.store.get<number>('ipd:' + ipHash)) ?? 0;
      if (perDay >= LIMITS.perIpPerDay) {
        return { ok: false, reason: 'ip_daily', usage: { ...usage, state: 'daily_limit', percentLeft: 0, retryAfterSec: secondsToUtcMidnight(now) } };
      }
      if (usage.state !== 'daily_limit') {
        await this.store.put('ipm:' + ipHash, { minute, n: perMin + 1 });
        await this.store.put('ipd:' + ipHash, perDay + 1);
      }
    }

    const hasLeft: Record<Provider, boolean> = {
      workers_ai: wai < LIMITS.workersAiPerDay,
      groq: groqEnabled && groq < LIMITS.groqPerDay,
    };
    const order: Provider[] = prefer === 'groq' ? ['groq', 'workers_ai'] : ['workers_ai', 'groq'];
    const pick = order.find((p) => hasLeft[p]);
    if (!pick) return { ok: false, reason: 'daily_limit', usage };
    const backup = order.find((p) => p !== pick && hasLeft[p]);
    const next = { wai: wai + (pick === 'workers_ai' ? 1 : 0), groq: groq + (pick === 'groq' ? 1 : 0) };
    await this.store.put(pick === 'workers_ai' ? 'wai' : 'groq', pick === 'workers_ai' ? next.wai : next.groq);
    return { ok: true, provider: pick, ...(backup ? { backup } : {}), usage: this.toUsage(next.wai, next.groq, groqEnabled, now) };
  }
}
