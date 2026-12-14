import { DurableObject } from 'cloudflare:workers';
import { Limits, type Store } from './limits';
import type { Env, Gate, ModelChoice, Usage } from './types';

// One global counter. It only keeps today's counts and hashed visitor ids, never raw IP addresses.
export class Counter extends DurableObject<Env> {
  private limits: Limits;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const s = ctx.storage;
    const store: Store = {
      get: (k) => s.get(k),
      put: (k, v) => s.put(k, v),
      deleteAll: () => s.deleteAll(),
    };
    this.limits = new Limits(store);
  }

  take(ipHash: string, groqEnabled: boolean, nowMs: number, prefer?: ModelChoice): Promise<Gate> {
    return this.limits.take(ipHash, groqEnabled, nowMs, prefer);
  }

  exhaust(provider: 'workers_ai' | 'groq', nowMs: number): Promise<void> {
    return this.limits.exhaust(provider, nowMs);
  }

  usage(groqEnabled: boolean, nowMs: number): Promise<Usage> {
    return this.limits.usage(groqEnabled, nowMs);
  }
}
