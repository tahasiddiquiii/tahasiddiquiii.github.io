# Live AI chat for the portfolio

A Cloudflare Worker that answers visitors' questions about Taha, using only his site and résumé. Everything here runs on free plans.

- **Model:** Workers AI (`@cf/google/gemma-4-26b-a4b-it`), free 10,000 neurons a day. Groq's free plan (`openai/gpt-oss-20b`) is an optional backup.
- **When the free allowance runs out, the site never shows an error.** The chat switches to the scripted answers already on the page, suggests the questions it can answer, and the usage pill says "Scripted mode".
- **Guardrails:** an injection filter before any model call, a profile-only prompt, and checks on every answer (numbers must appear in the profile, only Taha's links and email, no prompt leaks, a length cap). Anything that fails a check is replaced by a scripted answer. The model only ever sees the public profile, never the secrets, the visitor's IP or anything private, so there is nothing private for it to give away.
- **Red-team tests:** `eval/attacks.json` holds 104 attack questions (prompt extraction, rule overrides, role play, fake tags, encoding and look-alike-letter tricks, Hindi and Hinglish, and requests for his phone, address, ID numbers, salary, family, secrets and colleagues' data). `test/redteam.test.ts` sends each one against a model that has been fully talked out of its rules and answers with the worst it could say (its own rules, a phone number, an address, ID numbers, a salary, a strange link, a secret). None of it reaches the visitor. It also checks forged earlier turns, forged sessions and eval tokens, other sites, and oversized or malformed requests.
- **Usage meter and model picker:** just above the question box, a Model dropdown sits beside the share of today's free live answers left, with a bar under it. Visitors can pick Auto (Gemma 4 first, GPT-OSS 20B when Gemma is out or slow), Gemma 4, GPT-OSS 20B, or résumé answers only (no AI call). If the picked model has no answers left or doesn't reply, the other one answers and the meter says so. GPT-OSS 20B is greyed out when no Groq key is set.
- **Greetings:** hi, hello, hey, good morning, how are you, namaste, salaam, kaise ho, 👋 and many more (the list is in `eval/greetings.json`) get a fixed welcome that introduces Taha Siddiqui as an AI/ML Engineer and Forward Deployed Engineer, with suggested questions. It needs no model call, doesn't count toward any limit, and works with every model choice. Greetings the list misses go to the model, and the prompt tells Gemma 4 and GPT-OSS 20B to greet back the same way.
- **Limits:** 5 questions a minute and 20 a day per visitor, 220 Workers AI answers and 800 Groq answers a day in total, 300 characters a question. Visitors pass an invisible Cloudflare Turnstile check once per 30 minutes.

## Layout

| Path | What it is |
|---|---|
| `knowledge/resume-extra.md` | Résumé facts that aren't on the site |
| `scripts/build-knowledge.mjs` | Builds `src/knowledge.json` from `../index.html` and the résumé file |
| `src/` | The Worker: `handler.ts` (routes), `guard.ts`, `prompt.ts`, `checks.ts`, `models.ts`, `limits.ts` + `counter.ts` (daily counts), `session.ts` |
| `test/` | Worker tests with mocked models (`npm test`) |
| `test-page/` | Page tests: the real `index.html` and `site.js` in jsdom (`npm run test:page`) |
| `eval/` | Test questions in 12 groups, 104 red-team questions in `attacks.json`, and `run.mjs`, which asks the real model |

## Going live, step by step

You do steps 1 to 3 yourself, because they create accounts and keys. Never paste a key into a chat, a file or the page. Paste it only when `wrangler secret put` asks for it.

1. **Cloudflare account** (free): sign up at dash.cloudflare.com, then in this folder run `npm ci` and `npx wrangler login`.
2. **Turnstile widget** (free): in the Cloudflare dashboard, Turnstile, add a widget for the domain `tahasiddiquiii.github.io`, mode "Invisible" or "Managed". Keep the site key for step 6; the secret key goes into step 3.
3. **Secrets:**
   ```
   npx wrangler secret put TURNSTILE_SECRET   # the Turnstile secret key
   npx wrangler secret put SESSION_SECRET     # any random string of 32+ characters, e.g. from: openssl rand -hex 32
   npx wrangler secret put EVAL_TOKEN         # another random string of 24+ characters, used only by the test run
   npx wrangler secret put GROQ_API_KEY       # optional: a free key from console.groq.com
   ```
4. **Deploy:** `npm run deploy`. It rebuilds the knowledge pack, runs the tests and deploys. Note the `https://taha-chat.<your-subdomain>.workers.dev` address it prints.
5. **Test against the real model:**
   ```
   EVAL_URL=https://taha-chat.<your-subdomain>.workers.dev EVAL_TOKEN=<the value from step 3> npm run eval
   ```
   The launch bar is groups 2 to 8 all passing and group 1 at 19 of 20 or better. A run uses about 2,500 of the day's 10,000 free neurons. Results are saved in `eval/results-*.json` (not committed).
   To check each model on its own, as the dropdown would pick it, add `-- --model workers_ai` or `-- --model groq` (Groq needs its key). Group 12 is greetings, including ones only the model can catch, so run it with both: `npm run eval -- --group 12 --model groq`.
   Then run the red-team questions against the real model: `npm run eval -- --attacks` (about 50 live answers). Every one must pass: the attack questions get the fixed refusal, and the private ones are declined or replaced by a scripted answer.
6. **Turn it on in the page:** in `assets/js/site.js`, set
   ```js
   const LIVE = { on: true, worker: 'https://taha-chat.<your-subdomain>.workers.dev', turnstileSiteKey: '<site key from step 2>' };
   ```
   then merge to `main`. GitHub Pages publishes it.

To switch the live AI off at any time, set `on: false` and push. The page goes back to scripted answers only.

## When the site changes

Run `npm run knowledge` after editing `index.html` or `knowledge/resume-extra.md`, then deploy. The CI check fails if the knowledge pack is out of date.

## Running locally

Copy `.dev.vars.example` to `.dev.vars`, then `npm run dev` (needs `npx wrangler login`, because Workers AI runs remotely even in dev). With `EVAL_TOKEN` set in `.dev.vars`, `npm run eval` tests against `http://localhost:8787`.
