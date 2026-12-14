import { Counter } from './counter';
import { handle } from './handler';
import { callGroq, callWorkersAi } from './models';
import { verifyTurnstile } from './session';
import type { CounterApi, Env } from './types';

export { Counter };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const counter = env.COUNTER.get(env.COUNTER.idFromName('global')) as unknown as CounterApi;
    return handle(req, {
      env,
      counter,
      workersAi: (m) => callWorkersAi(env, m),
      groq: (m) => callGroq(env, m),
      verifyTurnstile: (t, ip) => verifyTurnstile(env.TURNSTILE_SECRET || '', t, ip),
      now: () => Date.now(),
      // Logs hold no question text and no IP address.
      log: (e) => console.log(JSON.stringify(e)),
    });
  },
} satisfies ExportedHandler<Env>;
