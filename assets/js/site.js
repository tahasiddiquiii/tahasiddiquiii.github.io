/* Portfolio v3. Everything readable is in the HTML; this file only enhances it.
   The "agent" is a scripted demo unless LIVE is switched on below. Then typed questions go to a free
   AI model through a Cloudflare Worker (chat-worker/), which answers only from this site and the résumé.
   If the live AI is busy, out of free answers for the day or unreachable, the scripted demo answers
   instead, quietly: the visitor never sees an error, only the usage pill and meter changing. No API keys live here. */
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const motionQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => motionQ.matches;
  const RESUME_LIGHT = 'documents/resume/Taha_Siddiqui_Resume_Lime_Light.pdf';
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

  /* ---------- Themes: dark or light, five accents, and a résumé PDF that matches each one ----------
     Every résumé has the same text (only the colours change), so each one reads the same in hiring software. */
  const ACCENTS = [['lime', 'Lime', '#c5f23d', '#4d7c0f'], ['ice', 'Ice', '#8fd0ff', '#0b5cad'], ['ember', 'Ember', '#ff7a3d', '#b4410f'], ['violet', 'Violet', '#b49bff', '#5b3cc4'], ['mono', 'Mono', '#f2f2f0', '#111315']];
  const accentKey = () => { const k = root.getAttribute('data-accent'); return ACCENTS.some((x) => x[0] === k) ? k : 'lime'; };
  const accentName = () => ACCENTS.find((x) => x[0] === accentKey())[1];
  const modeName = () => (currentTheme() === 'light' ? 'Light' : 'Dark');
  const themeLabel = () => accentName() + ' · ' + modeName();
  const resumeFile = () => 'Taha_Siddiqui_Resume_' + accentName() + '_' + modeName() + '.pdf';
  const resume = () => 'documents/resume/' + resumeFile();
  const syncResume = () => {
    const href = resume(); const file = resumeFile(); const label = themeLabel();
    const spoken = 'Download résumé, ' + accentName() + ' ' + modeName().toLowerCase() + ' theme (PDF)';
    $$('a[download][href^="documents/"]').forEach((a) => { a.setAttribute('href', href); a.setAttribute('download', file); });
    $$('.dl-label').forEach((n) => { n.textContent = 'Download résumé · ' + label + ' (PDF)'; });
    $$('.nav-resume').forEach((n) => { n.setAttribute('aria-label', spoken); n.setAttribute('title', 'Résumé in your theme: ' + label); });
    $$('.tp-r-name').forEach((n) => { n.textContent = label; });
    $$('.tp-thumb').forEach((im) => { im.src = 'images/resume/' + accentKey() + '-' + currentTheme() + '.jpg'; im.alt = 'Preview of the résumé in ' + accentName() + ', ' + modeName().toLowerCase() + ' theme'; });
    $$('.tp-modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === currentTheme())));
    $$('.tp-accents button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === accentKey())));
  };
  const applyTheme = (t, save) => {
    if (save && !still()) { root.classList.add('theme-fade'); setTimeout(() => root.classList.remove('theme-fade'), 350); }
    root.setAttribute('data-theme', t);
    if (themeMeta) themeMeta.setAttribute('content', t === 'light' ? '#faf9f6' : '#0b0c0e');
    if (themeBtn) themeBtn.setAttribute('aria-label', 'Theme: ' + accentName() + ', ' + (t === 'light' ? 'light' : 'dark') + '. Change theme');
    syncResume();
    if (save) { try { localStorage.setItem('theme', t); } catch (e) { /* private mode */ } }
  };
  const toggleTheme = () => applyTheme(currentTheme() === 'light' ? 'dark' : 'light', true);
  const applyAccent = (k, save) => {
    if (k === 'lime') root.removeAttribute('data-accent'); else root.setAttribute('data-accent', k);
    if (save) { try { localStorage.setItem('accent', k); } catch (e) { /* private mode */ } }
    applyTheme(currentTheme(), false); // re-setting the theme repaints the stars, trail and 3D scene in the new colour
  };
  applyTheme(currentTheme(), false);

  // The theme panel: mode, accent and the matching résumé in one place
  const panel = $('#theme-panel');
  const dropHint = () => { const hint = $('.theme-hint'); if (hint) hint.hidden = true; };
  const openPanel = (open) => {
    if (!panel || !themeBtn) return;
    panel.hidden = !open;
    themeBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      try { localStorage.setItem('theme-hint', 'seen'); } catch (e) { /* private mode */ }
      dropHint();
      const first = $('.tp-accents button[aria-pressed="true"]', panel) || $('button', panel);
      if (first) first.focus({ preventScroll: true });
    }
  };
  if (themeBtn) themeBtn.addEventListener('click', (e) => { e.stopPropagation(); if (panel) openPanel(panel.hidden); else toggleTheme(); });
  if (panel) {
    $$('.tp-modes button', panel).forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.mode, true)));
    $$('.tp-accents button', panel).forEach((b) => b.addEventListener('click', () => applyAccent(b.dataset.k, true)));
    $$('.tp-close', panel).forEach((b) => b.addEventListener('click', () => { openPanel(false); themeBtn.focus({ preventScroll: true }); }));
    panel.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', () => { if (!panel.hidden) openPanel(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { openPanel(false); themeBtn.focus({ preventScroll: true }); } });
  }
  // A first-visit hint so people find the themes (shown once, then never again)
  if (themeBtn && panel) {
    let seen = 'seen';
    try { seen = localStorage.getItem('theme-hint'); } catch (e) { /* private mode */ }
    if (!seen) {
      setTimeout(() => {
        if (!panel.hidden || $('.theme-hint')) return;
        const tip = document.createElement('p');
        tip.className = 'theme-hint'; tip.setAttribute('role', 'status');
        tip.textContent = 'Try a theme. Your résumé download matches it.';
        document.body.appendChild(tip);
        try { localStorage.setItem('theme-hint', 'seen'); } catch (e) { /* private mode */ }
        setTimeout(dropHint, 7000);
      }, 2600);
    }
  }
  // Say which résumé is downloading, so the theme match is clear
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[download][href^="documents/resume/"]');
    if (a && typeof toast === 'function') toast('Downloading your ' + themeLabel() + ' résumé');
  });
  osLight.addEventListener('change', (e) => {
    let saved = null;
    try { saved = localStorage.getItem('theme'); } catch (err) { /* ignore */ }
    if (!saved) applyTheme(e.matches ? 'light' : 'dark', false);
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

  const downloadResume = () => {
    const a = document.createElement('a');
    a.href = resume(); a.download = '';
    document.body.appendChild(a); a.click(); a.remove();
  };

  /* ---------- Live agent switch ----------
     Leave `on` false until the Worker is deployed and the Turnstile widget exists. */
  const LIVE = {
    on: true,
    worker: 'https://taha-chat.siddiquitaha72.workers.dev', // the chat Worker on Cloudflare
    turnstileSiteKey: '0x4AAAAAAGvSOx3q7LS9mYvz', // the public site key of the Turnstile widget
  };
  const liveOn = () => Boolean(LIVE.on && LIVE.worker && LIVE.turnstileSiteKey);

  /* ---------- Scripted agent ---------- */
  const C = {
    stockwiz: ['StockWiz', '#stockwiz'],
    rpa: ['RPA Technologies', '#rpa'],
    deardoc: ['Dear-Doc', '#dear-doc'],
    mittarv: ['Mitt Arv', '#mitt-arv'],
    resume: ['Résumé PDF', RESUME_LIGHT, true],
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
      tools: [['source: résumé · role, stack', 'prewritten']],
      p: 'Taha is an AI engineer and Forward Deployed Engineer with 4+ years building LLM, RAG and multi-agent apps with Python, FastAPI, React and AWS. He builds and supports them in production, including in healthcare.',
      cites: ['stockwiz', 'rpa', 'resume'],
    },
    debug: {
      q: 'How do you debug a production issue?',
      tools: [['source: résumé · debugging process', 'prewritten']],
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
      tools: [['source: site · when the AI answers wrong', 'prewritten']],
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
      tools: [['source: site · healthcare projects', 'prewritten']],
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
      tools: [['source: résumé · skills', 'prewritten']],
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
      tools: [['file: résumé PDF', 'ready']],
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
  const plainText = (s) => [s.p, ...(s.items || []).map(([b, t]) => (b ? b + ': ' : '') + t)].join(' ');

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
      const a = el('a', 'btn btn-acc btn-sm dl', 'Download résumé (PDF) ↓');
      a.href = resume(); a.download = '';
      li.appendChild(a);
    }
    if (s.cites && s.cites.length) li.appendChild(citesNode(s.cites));
    if (s.tag === 'scripted') li.appendChild(el('span', 'tag-scripted', 'scripted answer'));
    if (s.next && s.next.length) li.appendChild(nextNode(s.next));
    srAns.textContent = plainText(s);
    scrollLog();
  };

  const fillInstant = (li, s) => {
    (s.tools || []).forEach(([c, m]) => li.appendChild(toolNode(c, m, true)));
    const ans = el('div', 'ans');
    if (s.p) ans.appendChild(el('p', '', s.p));
    if (s.items) {
      const ul = el('ul');
      s.items.forEach(([b, t]) => { const item = el('li'); if (b) item.appendChild(el('b', '', b + ': ')); item.appendChild(document.createTextNode(t)); ul.appendChild(item); });
      ans.appendChild(ul);
    }
    li.appendChild(ans);
    finish(li, s);
  };
  const userBubble = (q) => {
    const u = el('li', 'msg user');
    u.appendChild(el('p', '', q));
    log.appendChild(u);
  };
  const renderInstant = (s) => {
    userBubble(s.q);
    const li = el('li', 'msg agent');
    log.appendChild(li);
    fillInstant(li, s);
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

  // Tool lines, then the answer streamed word by word, then cites and suggestions.
  const animateAgent = async (li, s, id) => {
    for (const [c, m] of s.tools || []) {
      const t = toolNode(c, m, Boolean(s.toolsDone));
      li.appendChild(t);
      scrollLog();
      if (s.toolsDone) continue;
      await sleep(780, id);
      t.className = 'tool done';
      t.lastChild.textContent = m;
    }
    const ans = el('div', 'ans streaming');
    cur.ans = ans;
    li.appendChild(ans);
    if (s.p) {
      const p = el('p');
      ans.appendChild(p);
      await stream(p, s.p, id);
    }
    if (s.items) {
      const ul = el('ul');
      ans.appendChild(ul);
      for (const [b, t] of s.items) {
        const item = el('li');
        if (b) item.appendChild(el('b', '', b + ': '));
        ul.appendChild(item);
        await stream(item, t, id);
      }
    }
    ans.classList.remove('streaming');
    finish(li, s);
    cur = null;
    setBusy(false);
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
      await animateAgent(li, s, id);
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
    used.add(key);
    press(key);
    play(s);
  };

  /* ---------- Suggestions after a scripted answer, so nobody is left stuck ---------- */
  const used = new Set();
  const ORDER = ['debug', 'wrong', 'health', 'stack', 'resume'];
  const TOPIC = {
    debug: ['debug', 'bug', 'issue', 'incident', 'fix', 'error', 'production', 'support', 'broke'],
    wrong: ['ai', 'llm', 'rag', 'wrong', 'prompt', 'retriev', 'hallucin', 'model', 'agent', 'answer'],
    health: ['health', 'medical', 'clinic', 'care', 'doctor', 'patient', 'physio'],
    stack: ['stack', 'skill', 'tech', 'python', 'react', 'language', 'tool', 'framework', 'aws', 'cloud'],
    resume: ['resume', 'cv', 'hire', 'job', 'contact', 'email', 'experience'],
  };
  const suggest = (q, avoid) => {
    const words = norm(q || '').split(/[^a-z0-9]+/).filter(Boolean);
    const score = (k) => TOPIC[k].filter((t) => words.some((w) => w.startsWith(t))).length;
    const left = ORDER.filter((k) => !used.has(k) && k !== avoid);
    if (left.length < 2) return ['resume', 'email'];
    return left.map((k, i) => [k, score(k), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 3).map(([k]) => k);
  };
  const chipLabel = (k) => { const c = chips.find((x) => x.dataset.ask === k); return c ? c.textContent : k; };
  const nextNode = (keys) => {
    const d = el('div', 'next');
    d.appendChild(el('span', 'lead', 'Try:'));
    keys.forEach((k) => {
      if (k === 'email') {
        if (!EMAIL) return;
        const a = el('a', 'chip', 'Email Taha');
        a.href = 'mailto:' + EMAIL;
        d.appendChild(a);
        return;
      }
      const b = el('button', 'chip', chipLabel(k));
      b.type = 'button';
      b.addEventListener('click', () => ask(k));
      d.appendChild(b);
    });
    return d;
  };

  // The scripted answer for a typed question. In live mode it is tagged and offers next questions.
  const scriptedFor = (q, fallback) => {
    const { best, score } = retrieve(q);
    const meta = score ? score + (score === 1 ? ' keyword match' : ' keyword matches') : 'no match';
    const call = 'résumé lookup: "' + (q.length > 32 ? q.slice(0, 32) + '…' : q) + '"';
    let s;
    if (best && best.go) {
      const g = SCRIPTS[best.go];
      s = { ...g, q, tools: [[call, meta], ...g.tools.slice(0, 1)] };
      last = best.go;
    } else if (best) {
      s = { q, tools: [[call, meta]], p: best.p, cites: best.cites };
    } else if (liveOn()) {
      s = { q, tools: [[call, meta]], p: 'I don’t have a scripted answer for that one. These I can answer right away:', cites: [] };
    } else {
      s = { q, tools: [[call, meta]], p: 'I can only answer from Taha’s résumé, and nothing there matched. Try one of the suggestions.', cites: [] };
    }
    if (liveOn()) {
      if (fallback) s.tag = 'scripted';
      s.next = suggest(q, best && best.go);
    }
    return s;
  };

  /* ---------- Greetings: "hi", "hello", "good morning", "namaste", "kaise ho"… get a welcome, with no model call ---------- */
  const GREETING_BODY = 'I’m the AI agent on Taha Siddiqui’s portfolio. Taha is an AI/ML Engineer and Forward Deployed Engineer who builds RAG pipelines, multi-agent systems and LLM apps that run in production. Ask me about his work, projects or stack, or pick a question below.';
  // Words a greeting can be made of. A message counts as a greeting only when every word is one of
  // these and at least one is a greeting word, so "hi, what is his stack?" still goes to the AI.
  const HELLO = {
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
  const greetingReply = (q) => {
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
    if (open === 'Hi!' && /\bgood (morning|afternoon|evening)\b/.test(t)) open = 'Good ' + /\bgood (morning|afternoon|evening)\b/.exec(t)[1] + '!';
    if (well) open += ' Doing well, thanks for asking.';
    if (meet) open += ' Nice to meet you too.';
    return open + ' ' + GREETING_BODY;
  };
  const greetFor = (q) => {
    const text = greetingReply(q);
    return text ? { q, tools: [['greet(visitor)', 'instant']], p: text, cites: [], next: suggest('') } : null;
  };

  const askFree = (q) => {
    press(null);
    play(greetFor(q) || scriptedFor(q, false));
  };

  /* ---------- Live agent: usage pill, session and the Worker call ---------- */
  const pill = $('#c-usage');
  const meter = $('#c-meter');
  // The model picker beside the usage bar. Auto uses the best free model that has answers left
  // (Gemma 4 first, GPT-OSS 20B as the backup). A visitor can also pin one model, or résumé answers only.
  const pick = $('#c-model');
  const SHORT = { workers_ai: 'Gemma 4', groq: 'GPT-OSS 20B', scripted: 'Résumé answers' };
  let choice = 'auto'; // what the visitor picked: auto | workers_ai | groq | scripted
  let model = 'workers_ai'; // which model answered last
  let note = ''; // why another model answered than the one picked
  let groqOn = true; // the Worker says whether GPT-OSS 20B can be used
  let usage = null; // { state, percentLeft, retryAfterSec }
  let busyUntil = 0;
  let downUntil = 0;
  let tick = null;
  let session = null; // { token, exp }
  const history = [];

  // The reset time is fixed when the Worker reports it, so the text stays right however long the page is open.
  const timeAt = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const resetIn = (u) => {
    if (u.retryAfterSec) return u.retryAfterSec;
    const n = new Date();
    return Math.ceil((Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime()) / 1000);
  };
  let wake = null; // asks the Worker again once the daily limit resets
  const PILL = {
    live: ['Live AI', '', (u) => u.percentLeft + '% of today’s free live answers left.'],
    few_left: ['Live AI', ' · few left today', (u) => 'Only ' + u.percentLeft + '% of today’s free live answers left. After that, answers come from the scripted demo until ' + timeAt(u.resetAt) + ' your time.'],
    daily_limit: ['Scripted mode', ' · daily AI limit reached', (u) => 'Today’s free live answers are used up. Live answers return at ' + timeAt(u.resetAt) + ' your time (5:30 AM in India). Until then, answers come from the scripted demo.'],
    busy: ['Scripted mode', ' · live again in a minute', () => 'Lots of questions in the last minute. Live answers return in ' + Math.max(1, Math.ceil((busyUntil - Date.now()) / 1000)) + ' s. Until then, answers come from the scripted demo.'],
    unavailable: ['Scripted mode', '', () => 'The live AI can’t be reached right now, so answers come from the scripted demo.'],
  };
  const renderPill = () => {
    if (!pill || !usage) return;
    const st = PILL[usage.state] ? usage.state : 'unavailable';
    const [label, more, detail] = PILL[st];
    const live = st === 'live' || st === 'few_left';
    const secs = Math.max(1, Math.ceil((busyUntil - Date.now()) / 1000));
    pill.dataset.state = st;
    pill.querySelector('.u-label').textContent = label;
    pill.querySelector('.u-more').textContent = st === 'busy' ? ' · live again in ' + secs + ' s' : more;
    pill.title = detail(usage);
    if (!meter) return;
    const pct = live ? usage.percentLeft : 0;
    meter.dataset.state = st;
    meter.dataset.choice = choice;
    if (pick) {
      pick.querySelector('option[value="auto"]').textContent = 'Auto · ' + SHORT[live ? model : 'scripted'];
      const g = pick.querySelector('option[value="groq"]');
      g.disabled = !groqOn;
      g.textContent = 'GPT-OSS 20B · Groq' + (groqOn ? '' : ' (off)');
      pick.value = choice;
    }
    meter.querySelector('.m-left').textContent = live ? pct + '% left today'
      : st === 'daily_limit' ? 'Daily AI limit reached'
        : st === 'busy' ? 'AI back in ' + secs + ' s' : 'AI offline';
    const bar = meter.querySelector('.u-bar');
    bar.style.setProperty('--pct', pct + '%');
    bar.setAttribute('aria-valuenow', String(pct));
    bar.setAttribute('aria-valuetext', live ? pct + '% of today’s free live answers left' : label);
    const d = meter.querySelector('.m-detail');
    const text = !live ? detail(usage)
      : choice === 'scripted' ? 'You picked résumé answers, so no AI model is used. Pick Auto to ask the live AI.'
        : note || (st === 'few_left' ? detail(usage) : '');
    d.hidden = !text;
    d.textContent = text;
  };
  const readModels = (m) => {
    if (!m || typeof m.groq !== 'boolean') return;
    groqOn = m.groq;
    if (!groqOn && choice === 'groq') choice = 'auto';
  };
  if (pick) {
    pick.addEventListener('change', () => {
      choice = ['auto', 'workers_ai', 'groq', 'scripted'].includes(pick.value) ? pick.value : 'auto';
      note = '';
      if (choice === 'workers_ai' || choice === 'groq') model = choice;
      renderPill();
    });
  }
  const setUsage = (u) => {
    if (!u || !u.state) return;
    usage = { state: u.state, percentLeft: Number(u.percentLeft) || 0, retryAfterSec: u.retryAfterSec };
    usage.resetAt = Date.now() + resetIn(usage) * 1000;
    clearInterval(tick);
    tick = null;
    clearTimeout(wake);
    wake = null;
    if (usage.state === 'daily_limit') wake = setTimeout(refreshStatus, Math.min(usage.resetAt - Date.now() + 5000, 2147483647));
    if (usage.state === 'busy') {
      busyUntil = Date.now() + (usage.retryAfterSec || 60) * 1000;
      tick = setInterval(() => {
        if (Date.now() >= busyUntil) { clearInterval(tick); tick = null; refreshStatus(); } else renderPill();
      }, 1000);
    }
    if (usage.state === 'unavailable') downUntil = Date.now() + 60000;
    renderPill();
  };
  const liveUsable = () => liveOn() && usage && (usage.state === 'live' || usage.state === 'few_left') && Date.now() >= busyUntil && Date.now() >= downUntil;

  const call = async (path, body) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 30000);
    try {
      return await fetch(LIVE.worker.replace(/\/$/, '') + path, body === undefined
        ? { signal: ctrl.signal }
        : { method: 'POST', signal: ctrl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    } finally {
      clearTimeout(t);
    }
  };
  async function refreshStatus() {
    try {
      const r = await call('/status');
      const j = r.ok ? await r.json() : null;
      if (j) readModels(j.models);
      setUsage(j ? j.usage : { state: 'unavailable', percentLeft: 0 });
    } catch (e) {
      setUsage({ state: 'unavailable', percentLeft: 0 });
    }
  }

  // Turnstile proves a person is asking. It loads only when someone types a first question.
  let tsLoad = null;
  const turnstileToken = () => {
    tsLoad = tsLoad || new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      sc.async = true;
      sc.onload = () => (window.turnstile ? res(window.turnstile) : rej(new Error('turnstile')));
      sc.onerror = () => { tsLoad = null; rej(new Error('turnstile')); };
      document.head.appendChild(sc);
    });
    return tsLoad.then((ts) => new Promise((res, rej) => {
      const box = $('#ts-box');
      box.textContent = '';
      const done = setTimeout(() => rej(new Error('turnstile timeout')), 20000);
      ts.render(box, {
        sitekey: LIVE.turnstileSiteKey,
        appearance: 'interaction-only',
        callback: (token) => { clearTimeout(done); res(token); setTimeout(() => { box.textContent = ''; }, 0); },
        'error-callback': () => { clearTimeout(done); rej(new Error('turnstile')); },
        'timeout-callback': () => { clearTimeout(done); rej(new Error('turnstile')); },
      });
    }));
  };
  const ensureSession = async () => {
    if (session && session.exp > Date.now() + 30000) return session.token;
    const token = await turnstileToken();
    const r = await call('/session', { turnstile: token });
    if (!r.ok) throw new Error('session ' + r.status);
    const j = await r.json();
    session = { token: j.session, exp: Date.now() + (j.ttlSec || 1800) * 1000 };
    readModels(j.models);
    setUsage(j.usage);
    return session.token;
  };
  const liveAnswer = async (q) => {
    const body = async () => ({ q, session: await ensureSession(), history: history.slice(-2), ...(choice === 'auto' ? {} : { model: choice }) });
    let r = await call('/chat', await body());
    if (r.status === 401) {
      session = null;
      r = await call('/chat', await body());
    }
    if (!r.ok) throw new Error('chat ' + r.status);
    return r.json();
  };

  // Turns the model's plain text into the same shape the scripted answers use.
  const toAnswer = (text) => {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const p = lines.filter((l) => !/^- /.test(l)).join(' ');
    const items = lines.filter((l) => /^- /.test(l)).map((l) => {
      const t = l.slice(2);
      const m = /^([^:]{2,32}):\s+(.+)$/.exec(t);
      return m ? [m[1], m[2]] : ['', t];
    });
    return { p, items: items.length ? items : null };
  };

  const askLive = async (q) => {
    const hello = greetFor(q);
    if (hello || choice === 'scripted') {
      askFree(q);
      return;
    }
    runId += 1;
    const id = runId;
    if (cur) stopMark();
    press(null);
    setBusy(true);
    userBubble(q);
    const li = el('li', 'msg agent');
    const think = el('span', 'thinking');
    think.innerHTML = '<i></i><i></i><i></i>';
    li.appendChild(think);
    log.appendChild(li);
    scrollLog();
    cur = { li, ans: null };
    let s = null;
    if (liveUsable()) {
      const t0 = performance.now();
      try {
        const r = await liveAnswer(q);
        if (id !== runId) return; // the visitor pressed stop
        if (r.provider === 'workers_ai' || r.provider === 'groq') {
          model = r.provider;
          note = choice !== 'auto' && choice !== model ? SHORT[choice] + ' had no free answers left or didn’t reply, so ' + SHORT[model] + ' answered.' : '';
        }
        setUsage(r.usage);
        if (r.mode === 'live' || r.mode === 'refusal') {
          const ms = Math.round(performance.now() - t0);
          s = { q, ...toAnswer(r.answer), toolsDone: true, tools: [['answer(live_ai, sources="site + résumé")', 'grounded · ' + ms + 'ms']] };
          s.cites = (r.cites || []).filter((k) => C[k]);
          if (r.mode === 'refusal') s.next = suggest(q);
          else history.push({ q, a: r.answer.slice(0, 600) });
        }
      } catch (e) {
        if (id !== runId) return;
        setUsage({ state: 'unavailable', percentLeft: usage ? usage.percentLeft : 0 });
      }
    }
    if (!s) s = scriptedFor(q, true);
    think.remove();
    if (still()) {
      fillInstant(li, s);
      cur = null;
      setBusy(false);
      return;
    }
    try {
      await animateAgent(li, s, id);
    } catch (e) {
      if (e !== STOP) throw e;
    }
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
      if (liveOn()) askLive(q); else askFree(q);
    });

    /* ---------- "Ask the agent about this": a project card hands its question to the chat ---------- */
    const askTyped = (q) => {
      const box = $('#console');
      if (box) box.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'center' });
      if (liveOn()) askLive(q); else askFree(q);
    };
    $$('.ask-about').forEach((b) => b.addEventListener('click', () => askTyped(b.dataset.q)));

    /* ---------- Match my job: a pasted job description is compared with the skills on this site, in the browser ---------- */
    const SKILLS = [
      ['Python', ['python'], 'StockWiz order engine, RPA agent platform', 'stockwiz'],
      ['FastAPI', ['fastapi'], 'StockWiz services, agentic-chat API', 'stockwiz'],
      ['LLMs', ['llm', 'llms', 'large language model', 'large language models', 'genai', 'generative ai', 'gen ai'], 'Strategy advisor, clinical assistant, agent platform', 'rpa'],
      ['RAG', ['rag', 'retrieval augmented', 'retrieval-augmented'], 'StockWiz strategy advisor, multi-RAG platform, agentic-chat', 'enterprise'],
      ['AI agents', ['agent', 'agents', 'agentic', 'multi-agent', 'multi agent', 'autonomous agents'], 'Multi-agent clinical assistant, agentic-chat', 'agentic'],
      ['LangChain', ['langchain'], 'StockWiz advisor, RPA platform', 'enterprise'],
      ['LangGraph', ['langgraph'], 'agentic-chat planner → responder graph', 'agentic'],
      ['CrewAI', ['crewai', 'crew ai'], 'Listed in the stack', 'stack'],
      ['Embeddings & vector search', ['embedding', 'embeddings', 'vector', 'vector database', 'vector db', 'pinecone', 'chromadb', 'chroma', 'milvus', 'qdrant', 'semantic search'], 'Ingestion pipelines, Qdrant in agentic-chat', 'enterprise'],
      ['Hybrid search', ['bm25', 'hybrid search', 'hybrid retrieval', 'reranking', 'reranker'], 'BM25 + semantic retrieval, FlashRank reranker', 'pipeline'],
      ['Prompt engineering', ['prompt', 'prompting', 'prompt engineering'], 'Prompt-first triage of wrong answers', 'triage'],
      ['Guardrails & evaluation', ['guardrail', 'guardrails', 'evaluation', 'evals', 'ragas', 'llm evaluation'], 'NeMo Guardrails, 6 RAGAS metrics, eval scripts', 'agentic'],
      ['LLM observability', ['observability', 'monitoring', 'langsmith', 'logfire', 'tracing', 'datadog'], 'Datadog at StockWiz, LangSmith and Logfire tracing', 'pipeline'],
      ['Local / open models', ['ollama', 'open-source llm', 'open source llm', 'local llm', 'qwen', 'llama'], 'Call-Analytics on Qwen2.5-3B via Ollama', 'calls'],
      ['React / Next.js', ['react', 'react.js', 'reactjs', 'next.js', 'nextjs'], 'Front ends, listed in the stack', 'stack'],
      ['TypeScript / JavaScript', ['typescript', 'javascript'], 'Listed in the stack', 'stack'],
      ['Node.js', ['node.js', 'nodejs', 'node', 'nestjs', 'express'], 'Listed in the stack', 'stack'],
      ['Flutter / Dart', ['flutter', 'dart', 'mobile'], '5 production Flutter apps, Dear-Doc, Mitt Arv', 'rpa'],
      ['REST APIs', ['rest', 'rest api', 'rest apis', 'api', 'apis', 'microservices'], 'Async Python services and REST APIs', 'stockwiz'],
      ['WebSockets / real-time', ['websocket', 'websockets', 'real-time', 'realtime', 'streaming', 'webrtc'], 'Market data pipelines, motion analysis', 'stockwiz'],
      ['SQL databases', ['sql', 'postgres', 'postgresql', 'mysql', 'timescaledb'], 'TimescaleDB for backtesting, PostgreSQL', 'stockwiz'],
      ['NoSQL & caching', ['mongodb', 'redis', 'dragonflydb', 'nosql', 'caching'], 'DragonflyDB caching at StockWiz', 'stockwiz'],
      ['AWS', ['aws', 'lambda', 'ecs', 's3', 'dynamodb', 'sqs', 'sns', 'api gateway', 'amazon web services'], '4+ years with AWS (ECS, Lambda, S3 and more)', 'stack'],
      ['GCP / Azure', ['gcp', 'google cloud', 'azure'], 'Listed in the stack', 'stack'],
      ['Docker & CI/CD', ['docker', 'container', 'containers', 'ci/cd', 'devops'], 'agentic-chat Dockerfile, CI/CD in the stack', 'agentic'],
      ['Machine learning', ['machine learning', 'ml', 'pytorch', 'tensorflow', 'keras', 'scikit-learn', 'sklearn', 'deep learning'], 'PyTorch, TensorFlow, Scikit-Learn in the stack', 'stack'],
      ['Computer vision', ['computer vision', 'opencv', 'mediapipe'], 'Motion analysis: 85% gain in evaluation accuracy', 'health'],
      ['Production support & debugging', ['debug', 'debugging', 'troubleshoot', 'troubleshooting', 'production support', 'incident', 'incidents', 'root cause', 'on-call'], 'Reproduce → isolate → fix → verify loop', 'process'],
      ['Customer-facing / forward deployed', ['forward deployed', 'customer-facing', 'customer facing', 'client-facing', 'client facing', 'deployment engineer', 'solutions engineer', 'customers', 'clients'], 'Framework reused across client deployments', 'enterprise'],
      ['Healthcare', ['healthcare', 'health', 'medical', 'clinical'], 'Clinical assistant over 10+ GB of medical data', 'health'],
      ['Fintech / trading', ['fintech', 'trading', 'finance', 'financial', 'payments'], 'StockWiz: 5,000+ orders per second', 'stockwiz'],
      ['Testing', ['unit test', 'unit tests', 'testing', 'test-driven', 'pytest', 'jest'], 'Unit tests at Dear-Doc, 30 tests in Call-Analytics', 'calls'],
      ['Agile & Jira', ['agile', 'scrum', 'jira'], 'Agile sprints at Mitt Arv', 'mittarv'],
    ];
    // Common requirements that this site doesn't mention, so a recruiter can see the gap honestly
    const OTHERS = ['java', 'golang', 'rust', 'c++', 'c#', '.net', 'scala', 'kotlin', 'swift', 'ruby', 'php', 'kubernetes', 'k8s', 'terraform', 'kafka', 'spark', 'airflow', 'dbt', 'snowflake', 'databricks', 'graphql', 'elasticsearch', 'llamaindex', 'hugging face', 'fine-tuning', 'fine tuning', 'mlops', 'sagemaker', 'bedrock', 'vertex ai', 'angular', 'vue', 'salesforce', 'tableau', 'power bi'];
    const esc = (k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const has = (text, k) => new RegExp('(^|[^a-z0-9+#.])' + esc(k) + '($|[^a-z0-9+#])', 'i').test(text);
    const jd = $('#jd');
    const jdOut = $('#jd-out');
    const jdBtn = $('#jd-go');
    if (jd && jdOut && jdBtn) {
      const run = () => {
        const text = (jd.value || '').toLowerCase();
        jdOut.innerHTML = '';
        if (text.trim().length < 40) { jdOut.appendChild(el('p', 'jd-note', 'Paste a few lines of the job description first.')); return; }
        const hits = SKILLS.filter(([, keys]) => keys.some((k) => has(text, k)));
        const gaps = OTHERS.filter((k) => has(text, k));
        const head = el('p', 'jd-score');
        head.appendChild(el('b', '', String(hits.length)));
        head.appendChild(document.createTextNode(hits.length === 1 ? ' skill in this description matches my work' : ' skills in this description match my work'));
        jdOut.appendChild(head);
        if (hits.length) {
          const ul = el('ul', 'jd-hits');
          hits.forEach(([name, , where, key]) => {
            const li = el('li');
            li.appendChild(el('b', '', name));
            const a = el('a', '', where);
            const c = C[key];
            a.href = c ? (c[2] ? resume() : c[1]) : '#work';
            li.appendChild(a);
            ul.appendChild(li);
          });
          jdOut.appendChild(ul);
        }
        if (gaps.length) {
          const g = el('p', 'jd-gaps');
          g.appendChild(el('b', '', 'Not on this site: '));
          g.appendChild(document.createTextNode(gaps.slice(0, 8).join(', ') + '. Ask me directly about these.'));
          jdOut.appendChild(g);
        }
        if (hits.length) {
          const b = el('button', 'btn btn-sm btn-acc', 'Ask the agent how I fit');
          b.type = 'button';
          const top = hits.slice(0, 5).map(([n]) => n).join(', ');
          const q = ('How does Taha’s experience fit a role that needs ' + top + '?').slice(0, 290);
          b.addEventListener('click', () => askTyped(q));
          const row = el('p', 'jd-actions');
          row.appendChild(b);
          if (EMAIL) { const m = el('a', 'btn btn-sm', 'Email me about the role'); m.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('A role that may fit you'); row.appendChild(m); }
          jdOut.appendChild(row);
        }
      };
      jdBtn.addEventListener('click', run);
    }
    if (liveOn() && pill) {
      pill.hidden = false;
      if (meter) meter.hidden = false;
      const input = $('#q');
      input.maxLength = 300;
      input.placeholder = 'Ask anything about Taha’s work…';
      $('label[for="q"]').textContent = 'Ask Taha’s agent a question';
      const note = $('.c-note');
      if (note) note.textContent = 'Live AI agent: answers come only from my site and résumé.';
      const how = $('.foot .how');
      if (how) how.textContent = 'Plain HTML, CSS and JavaScript on GitHub Pages. The chat agent uses a free AI model through a Cloudflare Worker and answers only from this site and the résumé.';
      setUsage({ state: 'live', percentLeft: 100 });
      refreshStatus();
    }
    if (!still()) {
      log.innerHTML = '';
      setTimeout(() => ask('intro'), 450);
    }
  }

  /* ---------- Phone menu: the section links fold into a menu button on narrow screens ---------- */
  const menuBtn = $('#menu-toggle');
  const topBar = $('.top');
  if (menuBtn && topBar) {
    const setMenu = (open) => {
      topBar.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    menuBtn.addEventListener('click', () => setMenu(!topBar.classList.contains('menu-open')));
    $$('#site-links a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && topBar.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); } });
    document.addEventListener('click', (e) => { if (topBar.classList.contains('menu-open') && !topBar.contains(e.target)) setMenu(false); });
  }

  /* ---------- Command palette ---------- */
  const dlg = $('#palette');
  const palQ = $('#pal-q');
  const palList = $('#pal-list');
  const openBtn = $('#open-palette');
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
    ['Download résumé (PDF)', 'File', () => downloadResume(), 'resume cv pdf print'],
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
      if (still()) return;
      entries.forEach((en) => { if (en.isIntersecting) setStage(Number(en.target.dataset.i)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    stages.forEach((s) => stageIO.observe(s));
    const pipe = $('#pipeline');
    // Every screen size: on a phone the trace becomes a slim bar that stays at the top while the layers scroll under it
    if (!still()) { pipe.classList.add('driven'); setStage(0); }
    const clearStage = () => {
      pipe.classList.toggle('driven', !still());
      if (still()) {
        stages.forEach((s) => s.classList.remove('on'));
        spans.forEach((s) => s.classList.remove('on', 'done'));
        if (traceState) traceState.textContent = '8 spans';
      } else setStage(0);
    };
    wide.addEventListener('change', clearStage);
    motionQ.addEventListener('change', clearStage);
  }

  /* ---------- Pipeline: keep the heading on screen with the trace only when both fit ---------- */
  const pipeGrid = $('.pipe-grid');
  const pipeStick = $('.pipe-stick');
  if (pipeGrid && pipeStick) {
    const fitStick = () => {
      pipeGrid.classList.remove('tall');
      const h = pipeStick.offsetHeight;
      if (wide.matches && h && h + 128 > window.innerHeight) pipeGrid.classList.add('tall');
    };
    fitStick();
    let fitT;
    window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fitStick, 120); }, { passive: true });
    window.addEventListener('load', fitStick);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitStick);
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
