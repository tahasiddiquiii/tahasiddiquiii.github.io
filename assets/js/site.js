/* Portfolio v3. Everything readable is in the HTML; this file only enhances it.
   The "agent" is a scripted demo: no LLM, no API keys, no network calls. */
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const motionQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => motionQ.matches;
  const RESUME_DARK = 'documents/Taha_Siddiqui_Resume_FDE.pdf';
  const RESUME_LIGHT = 'documents/Taha_Siddiqui_Resume_FDE_Light.pdf';
  // Which résumé downloads: the visitor's pick on a Dark/Light switch, otherwise the current site theme
  let resumeChoice = null;
  const resumeVer = () => resumeChoice || (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  const resume = (v = resumeVer()) => (v === 'light' ? RESUME_LIGHT : RESUME_DARK);
  const syncResume = () => {
    const v = resumeVer();
    $$('a[href^="documents/Taha_Siddiqui_Resume_FDE"]').forEach((a) => a.setAttribute('href', resume(v)));
    $$('.dl-label').forEach((n) => { n.textContent = 'Download ' + v + ' résumé (PDF)'; });
    $$('a.dl').forEach((n) => { n.textContent = 'Download ' + v + ' résumé (PDF) ↓'; });
    $$('.nav-resume').forEach((n) => n.setAttribute('aria-label', 'Download résumé, ' + v + ' version (PDF)'));
    $$('.seg button').forEach((b) => {
      const on = b.dataset.ver === v;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
  };
  const mailLink = $('.mail a[href^="mailto:"]');
  const EMAIL = mailLink ? mailLink.textContent.trim() : '';
  const root = document.documentElement;
  if (still()) root.classList.add('static');
  motionQ.addEventListener('change', () => root.classList.toggle('static', still()));

  /* ---------- Theme switch: OS setting by default, a click overrides and is remembered ---------- */
  const themeBtn = $('#theme-toggle');
  const themeMeta = $('meta[name="theme-color"]');
  const osLight = window.matchMedia('(prefers-color-scheme: light)');
  const currentTheme = () => (root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  const applyTheme = (t, save) => {
    if (save && !still()) { root.classList.add('theme-fade'); setTimeout(() => root.classList.remove('theme-fade'), 350); }
    root.setAttribute('data-theme', t);
    if (themeMeta) themeMeta.setAttribute('content', t === 'light' ? '#f6f7f4' : '#0b0c0e');
    if (themeBtn) themeBtn.setAttribute('aria-label', t === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    // Switching the site theme resets every résumé switch to match it
    resumeChoice = null;
    syncResume();
    if (save) { try { localStorage.setItem('theme', t); } catch (e) { /* private mode */ } }
  };
  const toggleTheme = () => applyTheme(currentTheme() === 'light' ? 'dark' : 'light', true);
  applyTheme(currentTheme(), false);
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
  osLight.addEventListener('change', (e) => {
    let saved = null;
    try { saved = localStorage.getItem('theme'); } catch (err) { /* ignore */ }
    if (!saved) applyTheme(e.matches ? 'light' : 'dark', false);
  });

  // Dark/Light résumé switches: radio groups with arrow-key support
  $$('.seg').forEach((seg) => {
    const pick = (v, focus) => {
      resumeChoice = v;
      syncResume();
      if (focus) { const b = seg.querySelector('[data-ver="' + v + '"]'); if (b) b.focus(); }
    };
    seg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => pick(b.dataset.ver, false)));
    seg.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      pick(resumeVer() === 'dark' ? 'light' : 'dark', true);
    });
  });
  syncResume();

  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Toast + copy email ---------- */
  const toastEl = $('#toast');
  let toastT;
  const toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 1800);
  };
  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch (e) {
      const t = document.createElement('textarea');
      t.value = EMAIL; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch (err) { /* ignore */ }
      t.remove();
    }
    toast('Copied');
  };
  const copyBtn = $('#copy');
  if (copyBtn) copyBtn.addEventListener('click', copyEmail);

  const downloadResume = (v) => {
    const a = document.createElement('a');
    a.href = resume(v); a.download = '';
    document.body.appendChild(a); a.click(); a.remove();
  };

  /* ---------- Scripted agent ---------- */
  const C = {
    stockwiz: ['StockWiz', '#stockwiz'],
    rpa: ['RPA Technologies', '#rpa'],
    deardoc: ['Dear-Doc', '#dear-doc'],
    mittarv: ['Mitt Arv', '#mitt-arv'],
    resume: ['Résumé PDF', RESUME_DARK, true],
    process: ['How I work', '#process'],
    triage: ['AI triage', '#triage'],
    health: ['Healthcare AI', '#work-health'],
    enterprise: ['Multi-RAG platform', '#work-enterprise'],
    agentic: ['agentic-chat', '#work-agentic'],
    calls: ['Call-Analytics', '#work-calls'],
    stack: ['Stack', '#stack'],
    edu: ['Education', '#education'],
    contact: ['Contact', '#contact'],
    exp: ['Experience', '#experience'],
    pipeline: ['Pipeline', '#pipeline'],
  };

  const SCRIPTS = {
    intro: {
      q: 'Who is Taha and what does he do?',
      tools: [['retrieve(resume, query="role, stack")', '3 chunks · 112ms']],
      p: 'Taha is a Forward Deployed Engineer with 4+ years in Python, FastAPI, React and AWS. He builds and supports LLM, RAG and multi-agent apps in production, including in healthcare.',
      cites: ['stockwiz', 'rpa', 'resume'],
    },
    debug: {
      q: 'How do you debug a production issue?',
      tools: [['retrieve(resume, query="debugging process")', '4 chunks · 96ms']],
      p: 'The same four steps every time:',
      items: [
        ['Reproduce', 'start from the user’s report. At Dear-Doc, that’s how he worked through UI defects in a live healthcare app.'],
        ['Isolate', 'trace the request through frontend, API, database and logs. He’s comfortable in code he didn’t write, like the FlutterFlow code he migrated to Flutter.'],
        ['Fix', 'the smallest change that follows existing patterns, plus a unit test.'],
        ['Verify', 'check before release and watch after. At StockWiz that means Datadog, and strategies go through backtesting and forward testing before going live.'],
      ],
      cites: ['process', 'deardoc', 'stockwiz'],
    },
    wrong: {
      q: 'What happens when an AI answer is wrong?',
      tools: [
        ['inspect(trace, span="prompt")', 'checked'],
        ['inspect(trace, span="retrieval")', 'checked'],
        ['inspect(trace, span="response")', 'checked'],
      ],
      p: 'He checks each layer on its own:',
      items: [
        ['Prompt', 'did the instruction, question and history reach the model as intended? Usually a prompt or config fix.'],
        ['Retrieval', 'did the right context come back? He checks the source, chunks, embeddings and hybrid BM25 + semantic ranking. Usually a data or index fix.'],
        ['Response', 'if prompt and context are right and the answer is still wrong, it’s model-level, so he escalates with a reproducible example.'],
      ],
      cites: ['triage', 'rpa'],
    },
    health: {
      q: 'Show me healthcare work',
      tools: [['search(projects, tag="healthcare")', '3 results · 88ms']],
      p: 'Three pieces of healthcare work:',
      items: [
        ['Clinical assistant', 'at RPA Technologies he delivered a multi-agent assistant for clinical summarization, diagnosis assistance and recovery recommendations over 10+ GB of medical data.'],
        ['Motion analysis', 'low-latency systems with WebRTC, OpenCV and MediaPipe for sports analytics and physiotherapy, improving evaluation accuracy by 85%.'],
        ['Dear-Doc', 'he maintained the women’s healthcare app: fixed UI defects, migrated FlutterFlow code to Flutter and wrote unit tests before releases.'],
      ],
      cites: ['health', 'rpa', 'deardoc'],
    },
    stack: {
      q: 'What’s your stack?',
      tools: [['retrieve(resume, section="skills")', '6 chunks · 74ms']],
      p: 'Grouped from the résumé:',
      items: [
        ['Backend', 'Python, FastAPI, Flask, Pydantic, Node.js, NestJS, REST APIs, WebSockets.'],
        ['AI', 'LLMs, RAG, LangChain, LangGraph, CrewAI, embeddings, hybrid BM25 + semantic retrieval, Pinecone, ChromaDB, Milvus.'],
        ['Frontend', 'React.js, Next.js, TypeScript, Flutter.'],
        ['Data', 'PostgreSQL, MongoDB, Redis, DragonflyDB, TimescaleDB.'],
        ['Cloud & ops', 'AWS, GCP, Azure, Docker, Datadog.'],
      ],
      cites: ['stack'],
    },
    resume: {
      q: 'Download résumé',
      tools: [['fetch(resume.pdf)', '1 file · 41ms']],
      p: 'Here’s the résumé as a PDF.',
      download: true,
      cites: [],
    },
  };

  // Toy retriever: keyword matching over a local list of facts.
  const FACTS = [
    { k: ['who', 'about', 'what does', 'what do you do', 'introduce'], go: 'intro' },
    { k: ['debug', 'bug', 'incident', 'production issue', 'outage', 'broke', 'fix'], go: 'debug' },
    { k: ['wrong', 'hallucinat', 'triage', 'bad answer', 'incorrect', 'prompt'], go: 'wrong' },
    { k: ['health', 'medical', 'clinic', 'physio', 'patient', 'doctor'], go: 'health' },
    { k: ['stack', 'skill', 'tech', 'tools', 'language', 'framework'], go: 'stack' },
    { k: ['resume', 'cv', 'pdf'], go: 'resume' },
    { k: ['location', 'located', 'based', 'city', 'jodhpur', 'india', 'where are you', 'where is he', 'where do you live'], p: 'Taha is based in India.', cites: ['contact'] },
    { k: ['email', 'contact', 'hire', 'reach', 'talk', 'mail'], p: 'Email is the fastest way to reach him. The address, a copy button and the résumé are in the contact section.', cites: ['contact', 'resume'] },
    { k: ['linkedin', 'github', 'social', 'profile'], p: 'LinkedIn and GitHub are both linked in the contact section. His open-source agents are on GitHub: agentic-chat and Call-Analytics.', cites: ['contact', 'agentic'] },
    { k: ['education', 'degree', 'university', 'college', 'mtech', 'm.tech', 'btech', 'b.tech', 'study', 'sage'], p: 'He’s pursuing an M.Tech in Artificial Intelligence at SAGE University, Bhopal (2025 – 2027), after a B.Tech (Hons.) in Computer Science – AI/ML there (2019 – 2023).', cites: ['edu'] },
    { k: ['stockwiz', 'trading', 'order', 'fintech', 'market', 'current'], p: 'At StockWiz (Feb 2025 – Present) he led the design of a RAG-based strategy advisor and architected a fan-out order engine processing 5,000+ orders per second, with Datadog monitoring.', cites: ['stockwiz'] },
    { k: ['rpa', 'enterprise', 'platform', 'avatar', 'voice', 'multi-rag', 'chatbot'], p: 'At RPA Technologies (Aug 2023 – Jan 2025) he built an enterprise multi-RAG, multi-LLM agent platform with ingestion for web, PDF and document sources, and a chatbot framework that switches context across LLMs.', cites: ['rpa', 'enterprise'] },
    { k: ['dear-doc', 'dear doc', 'duly', 'flutterflow', 'women'], p: 'At Duly Care (Apr 2023 – Jul 2023) he maintained the Dear-Doc women’s healthcare app, migrated FlutterFlow code to Flutter and wrote unit tests ahead of releases.', cites: ['deardoc'] },
    { k: ['mitt', 'arv', 'intern'], p: 'At Mitt Arv (Nov 2022 – Mar 2023) he built and debugged the Flutter app, integrated REST APIs and owned features through QA.', cites: ['mittarv'] },
    { k: ['agentic', 'langgraph', 'guardrail', 'qdrant', 'ragas', 'rerank', 'open source', 'open-source'], p: 'agentic-chat is his open-source agentic RAG system: LangGraph planner → retriever → reranker → responder, NeMo Guardrails, Qdrant, FlashRank and a RAGAS suite with 6 metrics.', cites: ['agentic'] },
    { k: ['call', 'transcript', 'ollama', 'qwen', 'cli', 'analytics'], p: 'Call-Analytics turns call transcripts into structured JSON with Qwen2.5-3B via Ollama on CPU. It has 30 unit tests that run in under 1 s and an evaluation script against hand labels.', cites: ['calls'] },
    { k: ['year', 'experience', 'how long', 'career', 'roles'], p: 'He has 4+ years of experience across four roles since November 2022: StockWiz, RPA Technologies, Duly Care (Dear-Doc) and Mitt Arv.', cites: ['exp'] },
    { k: ['rag', 'retriev', 'embedding', 'bm25', 'vector', 'chunk'], p: 'He has built ingestion, chunking, embeddings and hybrid BM25 + semantic retrieval, and context switching across multiple LLMs.', cites: ['pipeline', 'enterprise'] },
  ];
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // A keyword matches a whole phrase, or the start of a word; longer keywords weigh more.
  const retrieve = (q) => {
    const n = norm(q);
    const words = n.split(/[^a-z0-9.+-]+/).filter(Boolean);
    const hit = (k) => (k.includes(' ') ? n.includes(k) : words.some((w) => w.startsWith(k)));
    let best = null; let score = 0; let hits = 0;
    for (const f of FACTS) {
      const found = f.k.filter(hit);
      const s = found.reduce((a, k) => a + k.length, 0);
      if (s > score) { score = s; best = f; hits = found.length; }
    }
    return { best, score: hits };
  };

  const log = $('#log');
  const status = $('#c-status');
  const srAns = $('#sr-answer');
  const stopBtn = $('#stop');
  const replayBtn = $('#replay');
  const chips = $$('.chip');
  const STOP = Symbol('stop');
  let runId = 0;
  let last = 'intro';
  let cur = null;

  const sleep = (ms, id) => new Promise((r) => setTimeout(r, ms)).then(() => { if (id !== runId) throw STOP; });
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const scrollLog = () => { log.scrollTop = log.scrollHeight; };
  const setBusy = (on) => {
    status.textContent = on ? 'thinking' : 'ready';
    status.classList.toggle('busy', on);
    stopBtn.disabled = !on;
  };
  const press = (key) => chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.ask === key)));

  const citesNode = (keys) => {
    const p = el('p', 'cites');
    keys.forEach((k) => {
      const [label, href, dl] = C[k];
      const a = el('a', '', label);
      a.href = dl ? resume() : href;
      if (dl) a.download = '';
      p.appendChild(a);
    });
    return p;
  };
  const toolNode = (call, meta, done) => {
    const d = el('div', 'tool ' + (done ? 'done' : 'run'));
    d.appendChild(el('code', '', '▸ ' + call));
    d.appendChild(el('span', 'meta', done ? meta : 'running…'));
    return d;
  };
  const plainText = (s) => [s.p, ...(s.items || []).map(([b, t]) => b + ': ' + t)].join(' ');

  // Stream text into a node word by word.
  const stream = async (node, text, id) => {
    const parts = text.split(/(\s+)/);
    const t = document.createTextNode('');
    node.appendChild(t);
    for (let i = 0; i < parts.length; i += 2) {
      t.data += parts[i] + (parts[i + 1] || '');
      if (i % 4 === 0) scrollLog();
      await sleep(18 + Math.random() * 30, id);
    }
  };

  const finish = (li, s) => {
    if (s.download) {
      const a = el('a', 'btn btn-acc btn-sm dl', 'Download ' + resumeVer() + ' résumé (PDF) ↓');
      a.href = resume(); a.download = '';
      li.appendChild(a);
    }
    if (s.cites && s.cites.length) li.appendChild(citesNode(s.cites));
    srAns.textContent = plainText(s);
    scrollLog();
  };

  const renderInstant = (s) => {
    const u = el('li', 'msg user');
    u.appendChild(el('p', '', s.q));
    log.appendChild(u);
    const li = el('li', 'msg agent');
    (s.tools || []).forEach(([c, m]) => li.appendChild(toolNode(c, m, true)));
    const ans = el('div', 'ans');
    ans.appendChild(el('p', '', s.p));
    if (s.items) {
      const ul = el('ul');
      s.items.forEach(([b, t]) => { const item = el('li'); item.appendChild(el('b', '', b + ': ')); item.appendChild(document.createTextNode(t)); ul.appendChild(item); });
      ans.appendChild(ul);
    }
    li.appendChild(ans);
    log.appendChild(li);
    finish(li, s);
  };

  const stopMark = () => {
    if (!cur) return;
    const { li, ans } = cur;
    $$('.thinking', li).forEach((t) => t.remove());
    $$('.tool.run', li).forEach((t) => { t.className = 'tool done'; t.lastChild.textContent = 'cancelled'; });
    if (ans) ans.classList.remove('streaming');
    li.appendChild(el('span', 'stopped', '■ stopped'));
    cur = null;
  };

  const play = async (s) => {
    runId += 1;
    const id = runId;
    if (cur) stopMark();
    if (still()) { renderInstant(s); return; }
    setBusy(true);
    try {
      const u = el('li', 'msg user');
      u.appendChild(el('p', '', s.q));
      log.appendChild(u);
      scrollLog();
      await sleep(380, id);
      const li = el('li', 'msg agent');
      const think = el('span', 'thinking');
      think.innerHTML = '<i></i><i></i><i></i>';
      li.appendChild(think);
      log.appendChild(li);
      scrollLog();
      cur = { li, ans: null };
      await sleep(650, id);
      think.remove();
      for (const [c, m] of s.tools || []) {
        const t = toolNode(c, m, false);
        li.appendChild(t);
        scrollLog();
        await sleep(780, id);
        t.className = 'tool done';
        t.lastChild.textContent = m;
      }
      const ans = el('div', 'ans streaming');
      cur.ans = ans;
      li.appendChild(ans);
      const p = el('p');
      ans.appendChild(p);
      await stream(p, s.p, id);
      if (s.items) {
        const ul = el('ul');
        ans.appendChild(ul);
        for (const [b, t] of s.items) {
          const item = el('li');
          item.appendChild(el('b', '', b + ': '));
          ul.appendChild(item);
          await stream(item, t, id);
        }
      }
      ans.classList.remove('streaming');
      finish(li, s);
      cur = null;
      setBusy(false);
    } catch (e) {
      if (e !== STOP) throw e;
    }
  };

  const stop = () => {
    runId += 1;
    stopMark();
    setBusy(false);
  };

  const ask = (key) => {
    const s = SCRIPTS[key];
    if (!s) return;
    last = key;
    press(key);
    play(s);
  };

  const askFree = (q) => {
    const { best, score } = retrieve(q);
    const meta = score ? score + (score === 1 ? ' match' : ' matches') + ' · ' + (40 + Math.floor(Math.random() * 80)) + 'ms' : '0 matches';
    const call = 'search(facts, q="' + (q.length > 32 ? q.slice(0, 32) + '…' : q) + '")';
    let s;
    if (best && best.go) {
      const g = SCRIPTS[best.go];
      s = { ...g, q, tools: [[call, meta], ...g.tools.slice(0, 1)] };
      last = best.go;
    } else if (best) {
      s = { q, tools: [[call, meta]], p: best.p, cites: best.cites };
    } else {
      s = { q, tools: [[call, meta]], p: 'I can only answer from Taha’s résumé, and nothing there matched. Try one of the suggestions.', cites: [] };
    }
    press(null);
    play(s);
  };

  if (log) {
    chips.forEach((c) => c.addEventListener('click', () => ask(c.dataset.ask)));
    stopBtn.addEventListener('click', stop);
    replayBtn.addEventListener('click', () => ask(last));
    $('#ask').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#q');
      const q = input.value.trim();
      if (!q) return;
      input.value = '';
      askFree(q);
    });
    if (!still()) {
      log.innerHTML = '';
      setTimeout(() => ask('intro'), 450);
    }
  }

  /* ---------- Command palette ---------- */
  const dlg = $('#palette');
  const palQ = $('#pal-q');
  const palList = $('#pal-list');
  const openBtn = $('#open-palette');
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  if (!isMac && openBtn) {
    const mod = $('.kbtn .mod');
    if (mod) mod.textContent = 'Ctrl ';
  }
  let opener = null;
  let active = 0;
  let shown = [];

  const jump = (id) => {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', '#' + id);
    const focusEl = id === 'top' ? $('#name') : (target.querySelector('h2[tabindex]') || target);
    if (focusEl) {
      if (!focusEl.hasAttribute('tabindex')) focusEl.setAttribute('tabindex', '-1');
      focusEl.focus({ preventScroll: true });
    }
  };
  const askFromPalette = (key) => {
    $('#console').scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'center' });
    log.focus({ preventScroll: true });
    ask(key);
  };

  const COMMANDS = [
    ['Go to top', 'Jump', () => jump('top'), 'home hero intro'],
    ['Highlights', 'Jump', () => jump('proof'), 'numbers proof stats'],
    ['Agent pipeline', 'Jump', () => jump('pipeline'), 'architecture rag llm'],
    ['How I work', 'Jump', () => jump('process'), 'reproduce isolate fix verify'],
    ['When the AI answers wrong', 'Jump', () => jump('triage'), 'prompt retrieval response'],
    ['Selected work', 'Jump', () => jump('work'), 'projects case studies portfolio'],
    ['Experience', 'Jump', () => jump('experience'), 'jobs roles timeline stockwiz rpa'],
    ['Stack', 'Jump', () => jump('stack'), 'skills tools technologies'],
    ['Education', 'Jump', () => jump('education'), 'degree university sage'],
    ['Contact', 'Jump', () => jump('contact'), 'email hire linkedin'],
    ['Ask: debugging', 'Agent', () => askFromPalette('debug'), 'production issue bug'],
    ['Ask: AI answer is wrong', 'Agent', () => askFromPalette('wrong'), 'triage hallucination'],
    ['Ask: healthcare', 'Agent', () => askFromPalette('health'), 'medical clinical'],
    ['Ask: stack', 'Agent', () => askFromPalette('stack'), 'skills'],
    ['Download résumé (dark)', 'File', () => downloadResume('dark'), 'resume cv pdf dark black'],
    ['Download résumé (light)', 'File', () => downloadResume('light'), 'resume cv pdf light white print'],
    ['Copy email', 'Action', copyEmail, 'contact mail'],
    ['Switch light / dark theme', 'Action', toggleTheme, 'theme mode appearance colour color'],
    ['Open GitHub', 'Link', () => window.open('https://github.com/tahasiddiquiii', '_blank', 'noopener'), 'code repos'],
    ['Open LinkedIn', 'Link', () => window.open('https://www.linkedin.com/in/taha-siddiqui-7759501a4/', '_blank', 'noopener'), 'profile'],
  ];

  const setActive = (i) => {
    const items = $$('li[role="option"]', palList);
    if (!items.length) { palQ.removeAttribute('aria-activedescendant'); return; }
    active = (i + items.length) % items.length;
    items.forEach((li, k) => li.setAttribute('aria-selected', String(k === active)));
    palQ.setAttribute('aria-activedescendant', items[active].id);
    items[active].scrollIntoView({ block: 'nearest' });
  };
  const runCmd = (i) => {
    const cmd = shown[i];
    if (!cmd) return;
    closePal(cmd[1] !== 'Jump' && cmd[1] !== 'Agent');
    cmd[2]();
  };
  const renderPal = () => {
    const q = norm(palQ.value.trim());
    shown = COMMANDS.filter(([label, kind, , kw]) => !q || norm(label + ' ' + kind + ' ' + kw).includes(q));
    palList.innerHTML = '';
    if (!shown.length) palList.appendChild(el('li', 'empty', 'No matches. Try “work” or “email”.'));
    shown.forEach(([label, kind], i) => {
      const li = el('li');
      li.id = 'pal-' + i;
      li.setAttribute('role', 'option');
      li.appendChild(el('span', '', label));
      li.appendChild(el('small', '', kind));
      li.addEventListener('click', () => runCmd(i));
      li.addEventListener('pointermove', () => { if (active !== i) setActive(i); });
      palList.appendChild(li);
    });
    setActive(0);
  };
  const openPal = () => {
    if (dlg.open) return;
    opener = document.activeElement;
    palQ.value = '';
    renderPal();
    dlg.showModal();
    palQ.focus();
  };
  function closePal(restore = true) {
    if (!dlg.open) return;
    dlg.close();
    if (restore && opener && opener.focus) opener.focus({ preventScroll: true });
  }

  if (dlg && openBtn) {
    openBtn.addEventListener('click', openPal);
    palQ.addEventListener('input', renderPal);
    palQ.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); runCmd(active); }
    });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closePal(); });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); closePal(); });
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (dlg.open) closePal(); else openPal();
      }
    });
  }

  /* ---------- Carousel: buttons, arrow keys, mouse drag, progress ---------- */
  const cards = $('#cards');
  if (cards) {
    const fill = $('#car-fill');
    const step = () => {
      const c = cards.querySelector('.card');
      return c ? c.getBoundingClientRect().width + 16 : cards.clientWidth * 0.8;
    };
    const go = (dir) => cards.scrollBy({ left: dir * step(), behavior: still() ? 'auto' : 'smooth' });
    $('#prev').addEventListener('click', () => go(-1));
    $('#next').addEventListener('click', () => go(1));
    cards.addEventListener('keydown', (e) => {
      if (e.target !== cards) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'Home') { e.preventDefault(); cards.scrollTo({ left: 0 }); }
      else if (e.key === 'End') { e.preventDefault(); cards.scrollTo({ left: cards.scrollWidth }); }
    });
    const progress = () => {
      const p = cards.scrollWidth > 0 ? (cards.scrollLeft + cards.clientWidth) / cards.scrollWidth : 1;
      if (fill) fill.style.setProperty('--p', Math.min(1, p).toFixed(3));
      cards.classList.toggle('end', p > 0.995);
    };
    cards.addEventListener('scroll', progress, { passive: true });
    window.addEventListener('resize', progress);
    progress();

    let down = false; let sx = 0; let sl = 0; let moved = false;
    cards.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('a, summary, button')) return;
      down = true; moved = false; sx = e.clientX; sl = cards.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; cards.classList.add('drag'); }
      if (moved) cards.scrollLeft = sl - dx;
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      if (moved) {
        const w = step();
        const target = Math.round(cards.scrollLeft / w) * w;
        cards.classList.remove('drag');
        cards.scrollTo({ left: target, behavior: still() ? 'auto' : 'smooth' });
        setTimeout(() => { moved = false; }, 0);
      }
    });
    cards.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  }

  /* ---------- Count-up proof strip (final values are already in the HTML) ---------- */
  const fmt = (n) => n.toLocaleString('en-US');
  if ('IntersectionObserver' in window && !still()) {
    const countIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        countIO.unobserve(en.target);
        const node = en.target;
        const end = Number(node.dataset.count);
        const suf = node.dataset.suffix || '';
        const t0 = performance.now();
        const dur = 1300;
        const tick = (t) => {
          const k = Math.min(1, Math.max(0, (t - t0) / dur));
          node.textContent = fmt(Math.round(end * (1 - (1 - k) ** 3))) + suf;
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.6 });
    $$('[data-count]').forEach((c) => countIO.observe(c));
  }

  /* ---------- Pipeline: the text column drives the sticky trace ---------- */
  const stages = $$('#stages li');
  const spans = $$('#spans li');
  const traceState = $('#trace-state');
  const wide = window.matchMedia('(min-width: 901px)');
  const setStage = (i) => {
    stages.forEach((s, k) => s.classList.toggle('on', k === i));
    spans.forEach((s, k) => { s.classList.toggle('on', k === i); s.classList.toggle('done', k < i); });
    if (traceState && spans[i]) traceState.textContent = 'span ' + (i + 1) + '/8 · ' + spans[i].querySelector('b').textContent.toLowerCase();
  };
  if ('IntersectionObserver' in window && stages.length) {
    const stageIO = new IntersectionObserver((entries) => {
      if (still() || !wide.matches) return;
      entries.forEach((en) => { if (en.isIntersecting) setStage(Number(en.target.dataset.i)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    stages.forEach((s) => stageIO.observe(s));
    const pipe = $('#pipeline');
    if (!still() && wide.matches) { pipe.classList.add('driven'); setStage(0); }
    const clearStage = () => {
      pipe.classList.toggle('driven', !still() && wide.matches);
      if (still() || !wide.matches) {
        stages.forEach((s) => s.classList.remove('on'));
        spans.forEach((s) => s.classList.remove('on', 'done'));
        if (traceState) traceState.textContent = '8 spans';
      } else setStage(0);
    };
    wide.addEventListener('change', clearStage);
    motionQ.addEventListener('change', clearStage);
  }

  /* ---------- Triage scanline + section reveals ---------- */
  if ('IntersectionObserver' in window) {
    const panels = $('#panels');
    if (panels) {
      const panelIO = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { panels.classList.add('in'); panelIO.disconnect(); } });
      }, { threshold: 0.35 });
      panelIO.observe(panels);
    }
    if (!still()) {
      // Elements stay fully visible; a short rise replays only as each one approaches the viewport.
      const revealIO = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.classList.add('rv', 'in');
          revealIO.unobserve(en.target);
        });
      }, { rootMargin: '0px 0px 12% 0px' });
      $$('.head, .stats li, .panel, .timeline > li, .groups > div, .edu li, .contact-card')
        .filter((n) => n.getBoundingClientRect().top > window.innerHeight * 1.12)
        .forEach((n) => revealIO.observe(n));
    }
  }

  /* ---------- Timeline progress drawn on scroll ---------- */
  const tl = $('#timeline');
  if (tl) {
    let ticking = false;
    const draw = () => {
      ticking = false;
      if (still()) { tl.style.setProperty('--tp', '1'); return; }
      const r = tl.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (window.innerHeight * 0.6 - r.top) / r.height));
      tl.style.setProperty('--tp', p.toFixed(3));
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
    draw();
  }

  /* ---------- Pointer: cursor glow + magnetic buttons (fine pointers only) ---------- */
  if (window.matchMedia('(pointer: fine)').matches) {
    document.addEventListener('pointermove', (e) => {
      const g = e.target.closest && e.target.closest('.glow');
      if (!g) return;
      const r = g.getBoundingClientRect();
      g.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      g.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
    $$('.mag').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        if (still()) return;
        const r = b.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) / r.width;
        const dy = (e.clientY - r.top - r.height / 2) / r.height;
        b.style.transform = 'translate(' + (dx * 8).toFixed(1) + 'px,' + (dy * 6).toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }
}
