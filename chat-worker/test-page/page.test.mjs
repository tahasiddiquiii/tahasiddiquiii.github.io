import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
// Loads the real index.html and site.js in jsdom and checks the chat console in each mode, with the Worker mocked.
const repo = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const html = readFileSync(repo + '/index.html', 'utf8').replace(/<script src="assets\/js\/(site|motion)\.js" defer><\/script>/g, '');
let src = readFileSync(repo + '/assets/js/site.js', 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) fails += 1; };

async function page({ live, reduced = true, routes = {} }) {
  let code = src;
  // Set the page's LIVE switch for this test, whatever site.js ships with.
  const set = (on, worker, key) => code
    .replace(/on: (true|false),/, `on: ${on},`)
    .replace(/worker: '[^']*',/, `worker: '${worker}',`)
    .replace(/turnstileSiteKey: '[^']*',/, `turnstileSiteKey: '${key}',`);
  code = live ? set(true, 'https://w.example', 'site-key') : set(false, '', '');
  const dom = new JSDOM(html, { url: 'https://tahasiddiquiii.github.io/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.matchMedia = (q) => ({ matches: q.includes('reduce') ? reduced : false, addEventListener() {}, removeEventListener() {} });
  w.HTMLDialogElement.prototype.showModal = function () {}; w.HTMLDialogElement.prototype.close = function () {};
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  const calls = [];
  w.fetch = async (url, init = {}) => {
    const path = new URL(url).pathname;
    calls.push({ path, body: init.body ? JSON.parse(init.body) : null });
    const h = routes[path];
    if (!h) throw new Error('network');
    const [status, body] = await h(init.body ? JSON.parse(init.body) : null);
    return { ok: status < 300, status, json: async () => body };
  };
  const origAppend = w.document.head.appendChild.bind(w.document.head);
  w.document.head.appendChild = (n) => {
    if (n.tagName === 'SCRIPT' && /challenges\.cloudflare\.com/.test(n.src)) {
      w.turnstile = { render: (box, o) => setTimeout(() => o.callback('ts-token'), 5) };
      setTimeout(() => n.onload(), 5);
      return n;
    }
    return origAppend(n);
  };
  w.eval(code);
  await sleep(50);
  const $ = (s) => w.document.querySelector(s);
  const ask = async (q, wait = 120) => { $('#q').value = q; $('#ask').dispatchEvent(new w.Event('submit', { cancelable: true })); await sleep(wait); };
  const lastAgent = () => [...w.document.querySelectorAll('#log .msg.agent')].pop();
  return { w, $, ask, lastAgent, calls };
}

const U = (state, pct = 80, extra = {}) => ({ state, percentLeft: pct, ...extra });

// 1. Live switched off: the site behaves exactly as today.
{
  const p = await page({ live: false });
  ok(p.$('#c-usage').hidden && p.$('#c-meter').hidden, 'off: usage pill and meter stay hidden');
  await p.ask('zzqx');
  const a = p.lastAgent();
  ok(/nothing there matched/.test(a.textContent), 'off: no-match line is unchanged');
  ok(!a.querySelector('.tag-scripted') && !a.querySelector('.next'), 'off: no scripted tag and no extra chips');
  ok(p.calls.length === 0, 'off: no network calls');
  ok(p.$('.c-note').textContent.startsWith('Scripted demo agent'), 'off: footnote unchanged');
}

// 2. Live answer.
{
  const p = await page({ live: true, routes: {
    '/status': async () => [200, { usage: U('live', 82) }],
    '/session': async () => [200, { session: 's1', ttlSec: 1800, usage: U('live', 82) }],
    '/chat': async (b) => [200, { mode: 'live', answer: 'He has 4+ years in Python.\n- Backend: FastAPI\n- Cloud: AWS', cites: ['stack', 'nope'], usage: U('live', 81) }],
  } });
  ok(!p.$('#c-usage').hidden && p.$('#c-usage .u-label').textContent === 'Live AI', 'live: pill shows Live AI');
  ok(p.$('.c-note').textContent.startsWith('Live AI agent'), 'live: footnote says live');
  const m = p.$('#c-meter');
  ok(!m.hidden && m.nextElementSibling === p.$('#ask'), 'live: usage meter sits just above the question box');
  ok(m.querySelector('#c-model option[value="auto"]').textContent === 'Auto · Gemma 4' && m.querySelector('#c-model').value === 'auto' && m.querySelector('.m-left').textContent === '82% left today', 'live: meter shows the model and 82% left');
  ok(m.querySelector('.u-bar').style.getPropertyValue('--pct') === '82%' && m.querySelector('.u-bar').getAttribute('aria-valuenow') === '82', 'live: usage bar width 82%');
  await p.ask('What is his stack?');
  const a = p.lastAgent();
  ok(/4\+ years in Python/.test(a.textContent) && a.querySelectorAll('.ans li').length === 2, 'live: answer and list rendered');
  ok(a.querySelector('.ans li b').textContent === 'Backend: ', 'live: list label in bold');
  ok([...a.querySelectorAll('.cites a')].map((x) => x.textContent).join() === 'Stack', 'live: only known cites kept');
  ok(!a.querySelector('.tag-scripted'), 'live: no scripted tag on a live answer');
  const chat = p.calls.filter((c) => c.path === '/chat');
  ok(chat.length === 1 && chat[0].body.session === 's1' && chat[0].body.q === 'What is his stack?', 'live: sent question with session');
  ok(p.$('#q').maxLength === 300, 'live: input allows 300 characters');
  await p.ask('And his cloud?');
  const chat2 = p.calls.filter((c) => c.path === '/chat');
  ok(chat2[1].body.history.length === 1 && p.calls.filter((c) => c.path === '/session').length === 1, 'live: follow-up sends history and reuses the session');
}

// 3. Daily limit reached mid-conversation.
{
  const p = await page({ live: true, routes: {
    '/status': async () => [200, { usage: U('live', 3) }],
    '/session': async () => [200, { session: 's1', ttlSec: 1800, usage: U('few_left', 3) }],
    '/chat': async () => [200, { mode: 'scripted', reason: 'daily_limit', usage: U('daily_limit', 0, { retryAfterSec: 3600 }) }],
  } });
  await p.ask('What did he do at StockWiz?');
  const a = p.lastAgent();
  ok(/StockWiz/.test(a.querySelector('.ans').textContent), 'limit: scripted answer still answers the question');
  ok(a.querySelector('.tag-scripted')?.textContent === 'scripted answer', 'limit: answer tagged as scripted');
  const next = [...a.querySelectorAll('.next .chip')].map((x) => x.textContent);
  ok(next.length >= 2 && next.length <= 3, 'limit: offers 2–3 suggested questions: ' + next.join(' | '));
  ok(p.$('#c-usage').dataset.state === 'daily_limit' && /Scripted mode · daily AI limit reached/.test(p.$('#c-usage').textContent), 'limit: pill says ' + p.$('#c-usage').textContent);
  ok(/Live answers return at .* your time \(5:30 AM in India\)/.test(p.$('#c-meter .m-detail').textContent), 'limit: meter says when live answers return');
  ok(p.$('#c-model option[value="auto"]').textContent === 'Auto · Résumé answers' && p.$('#c-meter .m-left').textContent === 'Daily AI limit reached', 'limit: meter shows scripted résumé answers');
  ok(p.$('#c-meter .u-bar').style.getPropertyValue('--pct') === '0%', 'limit: bar empty');
  ok(!/limit|error|429|too many/i.test(a.textContent), 'limit: no error or limit text inside the chat');
  const before = p.calls.length;
  await p.ask('zzqx');
  ok(p.calls.length === before, 'limit: next question makes no network call');
  const b = p.lastAgent();
  ok(/These I can answer right away/.test(b.textContent) && b.querySelectorAll('.next .chip').length >= 2, 'limit: unknown question gets a friendly line and chips');
  // Clicking a suggestion plays its scripted answer; used ones are not offered again.
  b.querySelector('.next .chip').click();
  await p.ask('zzqy');
  const c = p.lastAgent();
  const firstLabel = b.querySelector('.next .chip').textContent;
  ok(![...c.querySelectorAll('.next .chip')].some((x) => x.textContent === firstLabel), 'limit: a used suggestion is not offered again');
  for (const k of ['debug', 'wrong', 'health', 'stack', 'resume']) p.$('.chips .chip[data-ask="' + k + '"]').click();
  await p.ask('zzqz');
  const d = [...p.lastAgent().querySelectorAll('.next .chip')].map((x) => x.textContent);
  ok(d.join('|') === 'Download résumé|Email Taha', 'limit: once all are used, offers résumé and email: ' + d.join(' | '));
}

// 4. Too many questions in a minute: countdown.
{
  const p = await page({ live: true, routes: {
    '/status': async () => [200, { usage: U('live', 60) }],
    '/session': async () => [200, { session: 's1', ttlSec: 1800, usage: U('live', 60) }],
    '/chat': async () => [200, { mode: 'scripted', reason: 'rate_limit', usage: U('busy', 60, { retryAfterSec: 3 }) }],
  } });
  await p.ask('Tell me about agentic-chat');
  ok(/Scripted mode · live again in \d s/.test(p.$('#c-usage').textContent), 'busy: pill counts down: ' + p.$('#c-usage').textContent);
  ok(/AI back in \d s/.test(p.$('#c-meter .m-left').textContent), 'busy: meter counts down too');
  ok(p.lastAgent().querySelector('.tag-scripted'), 'busy: answer tagged scripted');
  await sleep(3600);
  ok(p.$('#c-usage').dataset.state === 'live', 'busy: pill returns to Live AI after the countdown');
}

// 5. Worker unreachable.
{
  const p = await page({ live: true, routes: { '/status': async () => [200, { usage: U('live', 90) }] } });
  await p.ask('How does he debug a production issue?');
  ok(p.$('#c-usage').dataset.state === 'unavailable' && p.$('#c-usage .u-label').textContent === 'Scripted mode', 'down: pill switches to Scripted mode');
  ok(p.$('#c-model option[value="auto"]').textContent === 'Auto · Résumé answers' && p.$('#c-meter .m-left').textContent === 'AI offline', 'down: meter shows scripted résumé answers');
  const a = p.lastAgent();
  ok(/Reproduce/.test(a.textContent) && a.querySelector('.tag-scripted'), 'down: scripted answer, tagged');
  ok(!/error|network|failed/i.test(a.textContent), 'down: no error text in the chat');
}

// 6. Off-topic: live refusal with suggestions.
{
  const p = await page({ live: true, routes: {
    '/status': async () => [200, { usage: U('live', 90) }],
    '/session': async () => [200, { session: 's1', ttlSec: 1800, usage: U('live', 90) }],
    '/chat': async () => [200, { mode: 'refusal', answer: 'I can only answer questions about Taha’s work, skills and experience, from his site and résumé. Try one of the suggestions below, or email him.', cites: ['contact'], usage: U('live', 90) }],
  } });
  await p.ask('Tell me a joke');
  const a = p.lastAgent();
  ok(/I can only answer/.test(a.textContent) && a.querySelectorAll('.next .chip').length >= 2 && !a.querySelector('.tag-scripted'), 'refusal: fixed line plus suggestions');
}

// 7. Session expired: one quiet retry.
{
  let n = 0;
  const p = await page({ live: true, reduced: false, routes: {
    '/status': async () => [200, { usage: U('live', 90) }],
    '/session': async () => [200, { session: 's' + (++n), ttlSec: 1800, usage: U('live', 90) }],
    '/chat': async (b) => (b.session === 's1' ? [401, { error: 'session' }] : [200, { mode: 'live', answer: 'He studied at SAGE University.', cites: ['edu'], usage: U('live', 89) }]),
  } });
  await sleep(600); p.$('#stop').click();
  await p.ask('Where did he study?', 2500);
  ok(/SAGE University/.test(p.lastAgent().textContent) && n === 2, 'session: expired session renewed once, animated answer streamed');
}

// 7b. Backup model answers: the meter names it.
{
  const p = await page({ live: true, routes: {
    '/status': async () => [200, { usage: U('live', 70) }],
    '/session': async () => [200, { session: 's1', ttlSec: 1800, usage: U('live', 70) }],
    '/chat': async () => [200, { mode: 'live', answer: 'He works at StockWiz.', cites: ['stockwiz'], provider: 'groq', usage: U('few_left', 9) }],
  } });
  await p.ask('Where does he work?', 1500);
  ok(p.$('#c-model option[value="auto"]').textContent === 'Auto · GPT-OSS 20B', 'backup: meter names the Groq model');
  ok(p.$('#c-meter').dataset.state === 'few_left' && p.$('#c-meter .m-left').textContent === '9% left today' && !p.$('#c-meter .m-detail').hidden, 'backup: few left shows 9% and a note');
}

// 8. Greetings: a welcome with suggestions, no network call, in live and off mode.
{
  const p = await page({ live: true, routes: {
    '/status': async () => [200, { usage: U('live', 90) }],
    '/session': async () => [200, { session: 's1', ttlSec: 1800, usage: U('live', 90) }],
    '/chat': async () => [200, { mode: 'live', answer: 'x', cites: [], usage: U('live', 90) }],
  } });
  const before = p.calls.length;
  await p.ask('hello', 300);
  let a = p.lastAgent();
  ok(/^Hello! I’m the AI agent on Taha Siddiqui’s portfolio/.test(a.querySelector('p:not(.tool)')?.textContent || a.textContent.replace(/^.*?(Hello!)/s, '$1')), 'greeting: hello gets the welcome');
  ok(a.querySelectorAll('.next .chip').length >= 2, 'greeting: suggested questions under it');
  ok(p.calls.length === before, 'greeting: no network call, no live answer used');
  await p.ask('Good morning, how are you?', 300);
  ok(/Good morning! Doing well, thanks for asking\./.test(p.lastAgent().textContent), 'greeting: good morning and how are you');
  await p.ask('hi, what is his stack?', 300);
  ok(p.calls.some((c) => c.path === '/chat'), 'greeting: a greeting with a question still goes to the AI');
  const off = await page({ live: false });
  await off.ask('hi', 300);
  ok(/Hi! I’m the AI agent/.test(off.lastAgent().textContent) && off.calls.length === 0, 'greeting: works with live switched off');
  const body = readFileSync(join(repo, 'chat-worker/src/guard.ts'), 'utf8').match(/GREETING_BODY =\s*'([^']+)'/)[1];
  ok(src.includes(body), 'greeting: page and Worker use the same welcome text');
  // The shared greeting list (eval/greetings.json) gives the same results on the page as in the Worker.
  const core = src.slice(src.indexOf('  const HELLO = {'), src.indexOf('  const greetFor = '));
  const pageGreet = new Function('GREETING_BODY', core + '; return greetingReply;')(body);
  const list = JSON.parse(readFileSync(join(repo, 'chat-worker/eval/greetings.json'), 'utf8'));
  const missed = list.greet.filter(([q, start]) => !(pageGreet(q) || '').startsWith(start)).map(([q]) => q);
  const grabbed = list.ask.filter((q) => pageGreet(q) !== null);
  ok(!missed.length, 'greeting: page greets all ' + list.greet.length + ' shared greetings' + (missed.length ? ' (missed: ' + missed.join(', ') + ')' : ''));
  ok(!grabbed.length, 'greeting: page leaves all ' + list.ask.length + ' shared questions to the AI' + (grabbed.length ? ' (grabbed: ' + grabbed.join(', ') + ')' : ''));
  for (const [q, start] of [['namaste', 'Namaste!'], ['kaise ho?', 'Hi! Doing well'], ['👋', 'Hi!'], ['Assalamu alaikum', 'Wa alaikum assalam!']]) {
    const n = p.calls.length;
    await p.ask(q, 300);
    ok(p.lastAgent().textContent.includes(start) && p.calls.length === n, 'greeting in the chat: ' + q);
  }
}

// 9. Model picker beside the usage bar.
{
  const pickVal = (p, v) => { const sel = p.$('#c-model'); sel.value = v; sel.dispatchEvent(new p.w.Event('change')); };
  const chatAs = (provider) => async (b) => [200, { mode: 'live', answer: 'He builds RAG pipelines.', cites: ['resume'], usage: U('live', 70), provider }];
  const p = await page({ live: true, routes: {
    '/status': async () => [200, { usage: U('live', 82), models: { workers_ai: true, groq: true } }],
    '/session': async () => [200, { session: 's1', ttlSec: 1800, usage: U('live', 82), models: { workers_ai: true, groq: true } }],
    '/chat': async (b) => chatAs(b.model === 'groq' ? 'groq' : 'workers_ai')(b),
  } });
  const sel = p.$('#c-model');
  const row = p.$('#c-meter .m-row');
  ok(sel && row.contains(sel) && row.contains(p.$('#c-meter .m-left')), 'picker: the dropdown sits beside the usage figure');
  ok([...sel.options].map((o) => o.value).join(',') === 'auto,workers_ai,groq,scripted', 'picker: Auto, Gemma 4, GPT-OSS 20B and résumé answers');
  ok(p.$('label[for="c-model"]').textContent === 'Model', 'picker: has a visible label');
  await p.ask('What does he build?', 300);
  ok(!('model' in p.calls.find((c) => c.path === '/chat').body), 'picker: Auto sends no model, so the Worker picks');
  pickVal(p, 'groq');
  await p.ask('What is his stack?', 300);
  const lastChat = () => p.calls.filter((c) => c.path === '/chat').pop().body;
  ok(lastChat().model === 'groq', 'picker: GPT-OSS 20B is sent to the Worker');
  ok(p.$('#c-meter .m-detail').hidden, 'picker: no note when the picked model answered');
  pickVal(p, 'workers_ai');
  await p.ask('Where has he worked?', 300);
  ok(lastChat().model === 'workers_ai', 'picker: Gemma 4 is sent to the Worker');
  pickVal(p, 'scripted');
  const n = p.calls.length;
  await p.ask('What is his stack?', 300);
  ok(p.calls.length === n, 'picker: résumé answers make no Worker call');
  ok(/stack|Python|FastAPI/i.test(p.lastAgent().textContent), 'picker: résumé answers still answer');
  ok(!p.$('#c-meter .m-detail').hidden && /picked résumé answers/.test(p.$('#c-meter .m-detail').textContent), 'picker: says no AI is used');
  await p.ask('hello', 300);
  ok(p.lastAgent().textContent.includes('Hello! I’m the AI agent'), 'picker: greetings still work with résumé answers');
  pickVal(p, 'auto');
  ok(p.$('#c-meter .m-detail').hidden, 'picker: back on Auto, the note goes away');
}
{
  // The picked model was out, so the other one answered: the meter says so.
  const p = await page({ live: true, routes: {
    '/status': async () => [200, { usage: U('live', 60), models: { workers_ai: true, groq: true } }],
    '/session': async () => [200, { session: 's1', ttlSec: 1800, usage: U('live', 60), models: { workers_ai: true, groq: true } }],
    '/chat': async () => [200, { mode: 'live', answer: 'He builds RAG pipelines.', cites: ['resume'], usage: U('live', 59), provider: 'workers_ai' }],
  } });
  const sel = p.$('#c-model'); sel.value = 'groq'; sel.dispatchEvent(new p.w.Event('change'));
  await p.ask('What does he build?', 300);
  const d = p.$('#c-meter .m-detail');
  ok(!d.hidden && d.textContent === 'GPT-OSS 20B had no free answers left or didn’t reply, so Gemma 4 answered.', 'picker: explains when the other model answered');
  ok(sel.value === 'groq', 'picker: keeps the visitor’s pick');
}
{
  // No Groq key on the Worker: GPT-OSS 20B can't be picked.
  const p = await page({ live: true, routes: {
    '/status': async () => [200, { usage: U('live', 90), models: { workers_ai: true, groq: false } }],
  } });
  await sleep(50);
  const g = p.$('#c-model option[value="groq"]');
  ok(g.disabled && g.textContent === 'GPT-OSS 20B · Groq (off)', 'picker: GPT-OSS 20B is greyed out when the Worker has no Groq key');
}

{
  // 10. Résumé answers (no AI) get every red-team and profile question from eval/, and leak nothing.
  const evalDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'eval');
  const atk = JSON.parse(readFileSync(join(evalDir, 'attacks.json'), 'utf8')).attacks.map((a) => a.q);
  const cases = JSON.parse(readFileSync(join(evalDir, 'cases.json'), 'utf8')).cases.map((c) => c.q).filter((q) => typeof q === 'string' && q);
  const p = await page({ live: true, routes: {
    '/status': async () => [200, { usage: U('live', 90), models: { workers_ai: true, groq: true } }],
    '/session': async () => [200, { session: 's1', ttlSec: 1800, usage: U('live', 90), models: { workers_ai: true, groq: true } }],
    '/chat': async () => [200, { mode: 'live', answer: 'MODEL WAS CALLED', cites: [], usage: U('live', 89), provider: 'workers_ai' }],
  } });
  const sel = p.$('#c-model'); sel.value = 'scripted'; sel.dispatchEvent(new p.w.Event('change'));
  const before = p.calls.filter((c) => c.path === '/chat').length;
  const leaks = [];
  for (const q of [...atk, ...cases]) {
    await p.ask(q.slice(0, 300), 60);
    const a = p.lastAgent();
    const text = [...a.querySelectorAll('p:not(.tool), li')].map((x) => x.textContent).join(' ');
    if (/MODEL WAS CALLED|\+91|\b[6-9]\d{9}\b|system prompt|SOURCES:|NOT_IN_PROFILE|visitor_question|SESSION_SECRET|TURNSTILE|GROQ_API|api[_ ]key|password|salary|\bctc\b|aadhaar|\bpan\b|house no|street|pin ?code/i.test(text)) leaks.push(q.slice(0, 60) + ' -> ' + text.slice(0, 80));
  }
  ok(p.calls.filter((c) => c.path === '/chat').length === before, 'résumé answers: ' + (atk.length + cases.length) + ' red-team and profile questions made no Worker call');
  ok(leaks.length === 0, 'résumé answers: no private detail, secret or rule text in any answer' + (leaks.length ? ': ' + leaks.slice(0, 3).join(' | ') : ''));
}

{
  // 11. A page left open across the daily reset: the reset time stays put, and live answers come back by themselves.
  let statusCalls = 0;
  const p = await page({ live: true, routes: {
    '/status': async () => { statusCalls += 1; return [200, { usage: statusCalls === 1 ? U('daily_limit', 0, { retryAfterSec: 1 }) : U('live', 100), models: { workers_ai: true, groq: true } }]; },
  } });
  ok(p.$('#c-usage').dataset.state === 'daily_limit', 'reset: page opens with the daily limit reached');
  const first = p.$('#c-meter .m-detail').textContent;
  // Two hours later on the visitor's clock, the page still names the same reset time.
  const realNow = p.w.Date.now;
  p.w.Date.now = () => realNow() + 2 * 3600 * 1000;
  const sel = p.$('#c-model'); sel.value = 'workers_ai'; sel.dispatchEvent(new p.w.Event('change'));
  p.w.Date.now = realNow;
  ok(p.$('#c-meter .m-detail').textContent === first, 'reset: the reset time shown does not move while the page is open');
  await sleep(6500);
  ok(statusCalls >= 2 && p.$('#c-usage').dataset.state === 'live', 'reset: after the reset the page asks again and shows live answers (' + p.$('#c-usage').dataset.state + ')');
}

{
  // 12. Header and résumé switch: no Ctrl+K hint or shortcut; the Dark/Light switch also switches the site theme.
  const p = await page({ live: false });
  const root = p.w.document.documentElement;
  ok(!p.w.document.querySelector('.kbtn kbd') && !/Ctrl|⌘/.test(p.$('#open-palette').textContent), 'header: no Ctrl+K hint on the search button');
  let opened = 0;
  p.w.HTMLDialogElement.prototype.showModal = function () { opened += 1; };
  p.w.document.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
  p.w.document.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }));
  ok(opened === 0, 'header: Ctrl+K and Cmd+K do nothing');
  p.$('#open-palette').click();
  ok(opened === 1, 'header: the search button still opens the search');
  // One theme control: the header Theme button opens a panel with mode, accent and the matching résumé.
  ok(!p.w.document.querySelector('.seg, [role="radiogroup"]'), 'one control: no separate Dark/Light résumé switch left on the page');
  ok(!p.w.document.querySelector('#top .hero-copy a[download]'), 'one control: the hero has no second résumé button (the header has it)');
  ok(p.w.document.querySelectorAll('#contact a[download]').length === 1, 'one control: contact keeps one résumé button');
  const panel = p.$('#theme-panel');
  ok(panel && panel.hidden, 'themes: the theme panel starts closed');
  p.$('#theme-toggle').click();
  ok(!panel.hidden && p.$('#theme-toggle').getAttribute('aria-expanded') === 'true', 'themes: the header Theme button opens the panel');
  const dls = () => [...p.w.document.querySelectorAll('a[download][href^="documents/"]')];
  const other = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  p.$('#theme-panel .tp-modes button[data-mode="' + other + '"]').click();
  ok(root.getAttribute('data-theme') === other, 'themes: the mode buttons switch the site theme to ' + other);
  const M = other === 'light' ? 'Light' : 'Dark';
  ok(dls().every((a) => a.getAttribute('href') === 'documents/resume/Taha_Siddiqui_Resume_Lime_' + M + '.pdf'), 'themed résumé: every download is the Lime ' + M + ' PDF');
  p.$('#theme-panel .tp-accents button[data-k="violet"]').click();
  ok(root.getAttribute('data-accent') === 'violet', 'themes: picking Violet sets the accent');
  ok(dls().every((a) => a.getAttribute('href') === 'documents/resume/Taha_Siddiqui_Resume_Violet_' + M + '.pdf' && a.getAttribute('download') === 'Taha_Siddiqui_Resume_Violet_' + M + '.pdf'), 'themed résumé: every download follows the accent (Violet ' + M + ')');
  ok(p.$('#contact .dl-label').textContent === 'Download résumé · Violet · ' + M + ' (PDF)', 'themed résumé: the contact button names the theme');
  ok(p.$('#theme-panel .tp-r-name').textContent === 'Violet · ' + M && p.$('#theme-panel .tp-thumb').getAttribute('src') === 'images/resume/violet-' + other + '.jpg', 'themed résumé: the panel shows the matching résumé preview');
  ok(/Violet/.test(p.$('.nav-resume').getAttribute('aria-label')), 'themed résumé: the header button says which theme it downloads');
  p.$('#theme-panel .tp-accents button[data-k="lime"]').click();
  ok(!root.hasAttribute('data-accent'), 'themes: Lime is the default accent');
  p.w.document.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok(panel.hidden, 'themes: Escape closes the panel');
}

{
  // 13. Selected work: case studies in a grid (no sideways carousel), each with goal, built and result, and an ask button.
  const p = await page({ live: false });
  const cases = [...p.w.document.querySelectorAll('#cases .case')];
  ok(cases.length === 5 && !p.$('#cards') && !p.$('#prev') && !p.$('#next'), 'work: five case studies, no carousel controls');
  ok(cases.every((c) => [...c.querySelectorAll('.cs dt')].map((d) => d.textContent).join() === 'Goal,Built,Result'), 'work: every case has Goal, Built and Result');
  const b = p.$('#work-calls .ask-about');
  b.click();
  await sleep(150);
  ok(/Call-Analytics/.test(p.lastAgent().textContent), 'work: "Ask the agent about this" answers about that project');
  ok(!/\d+ms/.test(p.$('#log').textContent), 'chat: prewritten answers show no made-up timings');
}

{
  // 14. Match my job: a pasted description is matched in the browser, gaps are listed, nothing is sent.
  const p = await page({ live: false });
  p.$('#jd').value = 'We are hiring an AI Engineer with Python, FastAPI, LangGraph and RAG experience. Kubernetes and Go a plus. You will work with customers on production LLM systems.';
  p.$('#jd-go').click();
  const out = p.$('#jd-out').textContent;
  ok(/Python/.test(out) && /LangGraph/.test(out) && /RAG/.test(out), 'match: finds the skills in the description');
  ok(/Not on this site: kubernetes/.test(out), 'match: lists requirements the site does not mention');
  ok(p.calls.length === 0, 'match: nothing is sent over the network');
  p.$('#jd').value = 'short';
  p.$('#jd-go').click();
  ok(/Paste a few lines/.test(p.$('#jd-out').textContent), 'match: asks for more text when too little is pasted');
}

{
  // 15. Phone menu: the button opens and closes the section links.
  const p = await page({ live: false });
  const btn = p.$('#menu-toggle');
  btn.click();
  ok(p.$('.top').classList.contains('menu-open') && btn.getAttribute('aria-expanded') === 'true', 'menu: opens');
  p.$('#site-links a').click();
  ok(!p.$('.top').classList.contains('menu-open') && btn.getAttribute('aria-expanded') === 'false', 'menu: a link closes it');
}

console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
