/* Portfolio v6 "agent universe": one 3D scene behind the whole page. The camera flies forward through a
   field of data nodes as you scroll, and the agent core (a network sphere) travels with you, swinging left,
   right, in and out at each section; in the intro it unfolds into the eight layers of an agent.
   Also: the journey rail (each section is a step of the agent's run), typed step lines, sideways scroll drift,
   the smooth Experience wave (when the sideways ride is not in use) and the accent themes.
   The particle stars and the cursor trail (motion.js) are left untouched. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const small = () => window.innerWidth < 760;
  const docTop = (el) => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };

  const cssColor = (name) => {
    const d = document.createElement('i');
    d.style.color = getComputedStyle(root).getPropertyValue(name).trim() || '#c5f23d';
    document.body.appendChild(d);
    const m = (getComputedStyle(d).color.match(/\d+(\.\d+)?/g) || [197, 242, 61]).map(Number);
    d.remove();
    return (m[0] << 16) | (m[1] << 8) | m[2];
  };
  const isLight = () => root.getAttribute('data-theme') === 'light';

  /* ---------- The agent's run: one step per section ---------- */
  const STEPS = [
    ['intro', 'Boot', 'agent.boot()', 'starting up'],
    ['top', 'Ask', 'agent.listen()', 'online, ask me anything'],
    ['proof', 'Observe', 'agent.observe()', 'reading the numbers'],
    ['match', 'Match', 'agent.compare(role)', 'checking your role against my skills'],
    ['pipeline', 'Plan', 'agent.plan()', 'mapping every layer'],
    ['process', 'Act', 'agent.act(issue)', 'working an issue end to end'],
    ['triage', 'Reflect', 'agent.reflect()', 'checking an answer that came back wrong'],
    ['work', 'Retrieve', 'agent.retrieve("work")', 'pulling up past projects'],
    ['experience', 'Remember', 'agent.memory.load()', 'four roles since 2022'],
    ['stack', 'Tools', 'agent.tools.list()', 'the toolkit'],
    ['education', 'Learn', 'agent.learn()', 'still training'],
    ['contact', 'Respond', 'agent.respond()', 'ready when you are'],
  ].map(([id, name, call, line]) => ({ id, name, call, line, el: document.getElementById(id) })).filter((s) => s.el);

  /* ---------- 1. The 3D universe ---------- */
  const intro = $('#intro');
  const cv = $('#core');
  const lis = $$('#layers li');
  const THREE = window.THREE;
  let ok = false;
  try { ok = !!(THREE && cv && (cv.getContext('webgl2') || cv.getContext('webgl'))); } catch (e) { ok = false; }
  let introP = 0, scrollV = 0, poseAt = null;

  if (ok) {
    const phone = small();
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !phone, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 2));
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(phone ? 55 : 45, 1, 0.1, 120);
    const DEPTH = phone ? 46 : 64; // how far the camera flies over the whole page

    // The core: points on a sphere, each with a place in one of eight clusters for the unfolded state
    const N = phone ? 260 : 460;
    const sphere = [], lined = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), t = i * 2.39996;
      sphere.push(new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r).multiplyScalar(1.75));
      const k = i % 8, a = Math.random() * Math.PI * 2, rr = Math.random() * 0.34;
      lined.push(new THREE.Vector3((k - 3.5) * 0.92 + Math.cos(a) * rr * 0.6, Math.sin(a) * rr + Math.sin(k * 1.3) * 0.22, Math.sin(a * 1.7) * rr));
    }
    const pos = new Float32Array(N * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pmat = new THREE.PointsMaterial({ size: phone ? 0.06 : 0.048, transparent: true, depthWrite: false });
    const pairs = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (sphere[i].distanceTo(sphere[j]) < 0.42 && pairs.length < N * 2.2) pairs.push(i, j);
    const lpos = new Float32Array(pairs.length * 3);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
    const lmat = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
    const core = new THREE.Group();
    const coreSpin = new THREE.Group();
    coreSpin.add(new THREE.Points(g, pmat), new THREE.LineSegments(lg, lmat));
    core.add(coreSpin);

    // Orbits: three tilted rings of light around the core, each carrying a small "agent" that runs along it
    const rings = [];
    const ringMat = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
    const runnerMat = new THREE.PointsMaterial({ size: phone ? 0.16 : 0.13, transparent: true, depthWrite: false });
    [[2.45, 1.2, 0.3], [2.9, -0.5, 1.1], [3.35, 0.35, -0.8]].forEach(([R, tx, tz], i) => {
      const pts = new THREE.EllipseCurve(0, 0, R, R * 0.92).getPoints(120).map((p) => new THREE.Vector3(p.x, p.y, 0));
      const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), ringMat);
      const rg = new THREE.Group(); rg.rotation.set(tx, 0, tz); rg.add(loop);
      const rp = new Float32Array(3); const rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
      rg.add(new THREE.Points(rgeo, runnerMat));
      core.add(rg);
      rings.push({ rg, R, rp, rgeo, speed: 0.35 + i * 0.18, phase: i * 2.1 });
    });
    scene.add(core);

    // The field: data nodes spread through the depth the camera flies through (they rush in and out)
    const M = phone ? 520 : 1100;
    const fpos = new Float32Array(M * 3);
    for (let i = 0; i < M; i++) {
      fpos[i * 3] = (Math.random() - 0.5) * (phone ? 18 : 30);
      fpos[i * 3 + 1] = (Math.random() - 0.5) * (phone ? 26 : 18);
      fpos[i * 3 + 2] = 6 - Math.random() * (DEPTH + 26);
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
    const fmat = new THREE.PointsMaterial({ size: phone ? 0.07 : 0.06, transparent: true, depthWrite: false, sizeAttenuation: true });
    const field = new THREE.Points(fg, fmat);
    scene.add(field);
    // A few glowing "agents" in the field, linked by faint threads, that drift as you pass
    const A = phone ? 14 : 26;
    const apos = new Float32Array(A * 3);
    for (let i = 0; i < A; i++) { apos[i * 3] = (Math.random() - 0.5) * (phone ? 12 : 22); apos[i * 3 + 1] = (Math.random() - 0.5) * (phone ? 16 : 12); apos[i * 3 + 2] = 2 - (i / A) * (DEPTH + 10); }
    const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(apos, 3));
    const amat = new THREE.PointsMaterial({ size: phone ? 0.26 : 0.22, transparent: true, depthWrite: false });
    const agents = new THREE.Points(ag, amat);
    const tpos = []; for (let i = 0; i < A - 1; i++) tpos.push(apos[i * 3], apos[i * 3 + 1], apos[i * 3 + 2], apos[i * 3 + 3], apos[i * 3 + 4], apos[i * 3 + 5]);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tpos, 3));
    const tmat = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
    scene.add(agents, new THREE.LineSegments(tg, tmat));

    const paint = () => {
      const c = cssColor('--acc'), ink = cssColor('--ink'), light = isLight();
      const blend = light ? THREE.NormalBlending : THREE.AdditiveBlending;
      [pmat, lmat, ringMat, runnerMat, amat, tmat].forEach((m) => { m.color.setHex(c); m.blending = blend; m.needsUpdate = true; });
      fmat.color.setHex(ink); fmat.blending = blend; fmat.needsUpdate = true;
      fmat.opacity = light ? 0.35 : 0.5;
    };
    paint();
    new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });

    // Where the core sits for each section, relative to the camera: [x, y, z, scale, opacity]
    const POSE = {
      intro: [0, 0.12, 0, 1, 1],
      top: [-2.9, 0.4, -3.5, 0.9, 0.55],
      proof: [3.1, -0.2, -5.5, 0.8, 0.45],
      match: [-3.2, -0.6, -4.5, 0.85, 0.42],
      pipeline: [3.0, 0.2, -3, 0.9, 0.55],
      process: [-3, 0.6, -6.5, 0.8, 0.4],
      triage: [3.2, -0.4, -3.5, 0.85, 0.45],
      work: [-3.2, 0.2, -5, 0.85, 0.4],
      experience: [2.9, 0.8, -7, 0.75, 0.38],
      stack: [0, -2.4, -5.5, 0.8, 0.4],
      education: [-2.8, 0.3, -4, 0.8, 0.45],
      contact: [2.4, 0.1, -1.6, 1.05, 0.8],
    };
    const PHONE = (p) => [p[0] * 0.28, p[1] * 0.5 + (p === POSE.intro ? 0.35 : 2.1), p[2] - 1.5, p[3], Math.min(p[4], p === POSE.intro ? 1 : 0.38)];
    let marks = [];
    const measureMarks = () => {
      const vh = window.innerHeight;
      marks = STEPS.filter((s) => POSE[s.id]).map((s) => ({ y: s.id === 'intro' ? 0 : docTop(s.el) + s.el.offsetHeight / 2 - vh / 2, p: small() ? PHONE(POSE[s.id]) : POSE[s.id] }));
    };
    poseAt = (y) => {
      if (!marks.length) return POSE.intro;
      if (y <= marks[0].y) return marks[0].p;
      for (let i = 1; i < marks.length; i++) {
        if (y <= marks[i].y) { const t = smooth((y - marks[i - 1].y) / Math.max(1, marks[i].y - marks[i - 1].y)); return marks[i - 1].p.map((v, k) => lerp(v, marks[i].p[k], t)); }
      }
      return marks[marks.length - 1].p;
    };

    const size = () => {
      const w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); measureMarks();
    };
    size();
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(size, 150); });
    window.addEventListener('load', measureMarks);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureMarks);

    let mx = 0, my = 0, tx = 0, ty = 0;
    window.addEventListener('pointermove', (e) => { tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5; }, { passive: true });

    const v = new THREE.Vector3();
    let last = performance.now(), spin = 0, camZ = 7, cur = POSE.intro.slice(), vel = 0, eCur = 0;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const y = window.scrollY, docH = Math.max(1, root.scrollHeight - window.innerHeight);
      const s = clamp(y / docH, 0, 1);
      vel += (scrollV - vel) * 0.08; scrollV *= 0.9;
      // Unfold inside the intro only
      // (it folds back into a sphere once you scroll on past the intro)
      const raw = still ? 0 : clamp((introP - 0.18) / 0.57, 0, 1) * (introP < 1 ? 1 : 0);
      eCur += ((raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2) - eCur) * (introP < 1 ? 0.35 : 0.06);
      const e = eCur;
      // Camera: forward through the field with the page, swaying left and right, leaning with the pointer
      const wantZ = 7 - s * DEPTH;
      camZ += (wantZ - camZ) * (still ? 1 : 0.08);
      mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
      cam.position.set(Math.sin(s * Math.PI * 3) * (small() ? 0.6 : 1.4) + mx * 0.8, Math.cos(s * Math.PI * 2) * 0.5 - my * 0.5, camZ);
      cam.rotation.set(-my * 0.06, -mx * 0.08 + Math.sin(s * Math.PI * 3) * 0.05, Math.sin(s * Math.PI * 4) * 0.03);
      // Core follows its pose for this point of the page, a little behind the scroll so it glides
      const want = poseAt(y);
      for (let k = 0; k < 5; k++) cur[k] += (want[k] - cur[k]) * (still ? 1 : 0.07);
      core.position.set(cam.position.x * 0.6 + cur[0], cur[1] + (small() ? 0.85 : 0.43) * e, camZ - 7 + cur[2]);
      core.scale.setScalar(cur[3]);
      if (!still) spin += dt * (0.18 + Math.min(1.5, Math.abs(vel) * 0.004)) * (1 - e);
      const T = Math.PI * 2, home = Math.round(spin / T) * T;
      coreSpin.rotation.y = spin + (home - spin) * e;
      coreSpin.rotation.x = (my * 0.5 + Math.sin(s * Math.PI * 2) * 0.35) * (1 - e);
      const squeeze = small() ? 1 - 0.52 * e : 1;
      const breathe = still ? 0 : Math.sin(now * 0.0009) * 0.04;
      for (let i = 0; i < N; i++) {
        v.copy(sphere[i]).multiplyScalar(1 + breathe).lerp(lined[i], e);
        if (!still) v.y += Math.sin(now * 0.0012 + i) * 0.015;
        pos[i * 3] = v.x * squeeze; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      }
      for (let k = 0; k < pairs.length; k++) { const p = pairs[k] * 3; lpos[k * 3] = pos[p]; lpos[k * 3 + 1] = pos[p + 1]; lpos[k * 3 + 2] = pos[p + 2]; }
      g.attributes.position.needsUpdate = true; lg.attributes.position.needsUpdate = true;
      // Rings tilt and spin; they fold away while the core is unfolded
      rings.forEach((r, i) => {
        r.rg.rotation.y += still ? 0 : dt * (0.12 + i * 0.05) * (i % 2 ? -1 : 1);
        r.rg.scale.setScalar(1 - e);
        const a = now * 0.001 * r.speed + r.phase;
        r.rp[0] = Math.cos(a) * r.R; r.rp[1] = Math.sin(a) * r.R * 0.92; r.rp[2] = 0; r.rgeo.attributes.position.needsUpdate = true;
      });
      const o = cur[4];
      pmat.opacity = 0.95 * o; lmat.opacity = (isLight() ? 0.32 : 0.22) * o * (1 - 0.4 * e);
      ringMat.opacity = (isLight() ? 0.22 : 0.16) * o; runnerMat.opacity = 0.9 * o;
      field.rotation.z = s * 0.6; agents.rotation.z = field.rotation.z;
      amat.opacity = isLight() ? 0.55 : 0.75; tmat.opacity = isLight() ? 0.12 : 0.1;
      if (intro) {
        intro.classList.toggle('unfold', e > 0.92);
        const lit = Math.floor(clamp((introP - 0.75) / 0.2, 0, 1) * 8.999);
        lis.forEach((li, i) => li.classList.toggle('on', e > 0.92 && i <= lit));
      }
      renderer.render(scene, cam);
      if (!still || needsDraw) { needsDraw = false; requestAnimationFrame(frame); }
    };
    let needsDraw = true;
    cv.classList.add('on');
    requestAnimationFrame(frame);
    if (still) window.addEventListener('scroll', () => { needsDraw = true; requestAnimationFrame(frame); }, { passive: true });
  } else {
    root.classList.add('no-core');
  }

  /* ---------- 2. Journey rail and typed step lines ---------- */
  const rail = document.createElement('ol');
  rail.className = 'journey'; rail.setAttribute('aria-label', 'Sections');
  rail.innerHTML = STEPS.map((s, i) => '<li><a href="#' + s.id + '"><i aria-hidden="true"></i><span>' + String(i + 1).padStart(2, '0') + ' · ' + s.name + '</span></a></li>').join('');
  const pill = document.createElement('p');
  pill.className = 'journey-pill'; pill.setAttribute('aria-hidden', 'true');
  document.body.append(rail, pill);
  const railLinks = $$('a', rail);
  // A typed line above each section title, like a step in an agent's trace
  const boots = [];
  STEPS.forEach((s) => {
    if (s.id === 'intro' || s.id === 'top') return;
    const head = $('.head', s.el) || $('h2', s.el)?.parentElement;
    if (!head) return;
    const b = document.createElement('p');
    b.className = 'boot'; b.setAttribute('aria-hidden', 'true');
    b.dataset.text = '▸ ' + s.call + '  ' + s.line;
    head.prepend(b);
    boots.push(b);
  });
  const type = (b) => {
    if (b.dataset.done) return; b.dataset.done = '1';
    const t = b.dataset.text;
    if (still) { b.textContent = t; return; }
    let i = 0;
    const step = () => { i += 2; b.innerHTML = t.slice(0, i).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '<span class="cur"></span>'; if (i < t.length) setTimeout(step, 22); };
    step();
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { type(en.target); io.unobserve(en.target); } }), { rootMargin: '0px 0px -12% 0px' });
    boots.forEach((b) => io.observe(b));
  } else boots.forEach(type);
  let curStep = -1;
  const setStep = (y) => {
    const vh = window.innerHeight;
    let i = 0;
    STEPS.forEach((s, k) => { if (docTop(s.el) - vh * 0.45 <= y) i = k; });
    if (i === curStep) return;
    curStep = i;
    railLinks.forEach((a, k) => { a.classList.toggle('on', k === i); a.classList.toggle('done', k < i); });
    const s = STEPS[i];
    pill.innerHTML = '<i></i><b>' + String(i + 1).padStart(2, '0') + '/' + STEPS.length + ' · ' + s.name + '</b> ' + s.line;
  };

  /* ---------- 3. Sideways drift ---------- */
  const tag = (els, k, alt) => els.forEach((el, i) => { if (!el.hasAttribute('data-px')) el.setAttribute('data-px', String(alt && i % 2 ? -k : k)); });
  if (!still) {
    tag($$('main .head').filter((h) => !h.closest('.pipe-stick') && !h.closest('.exp-side')), 0.12, true);
    tag($$('#proof .stats li'), 0.06, true);
    tag($$('#cases .case'), 0.06, true);
    tag($$('#steps > li'), 0.05, true);
    tag($$('#panels .panel'), 0.05, true);
    tag($$('#stack .core li'), 0.07, true);
    tag($$('#education li'), 0.07, true);
    tag($$('.match-card, .contact-card'), -0.04, false);
  }
  const drift = $$('[data-px]').map((el) => ({ el, k: Number(el.dataset.px) || 0, top: 0, h: 0 }));
  const measure = () => drift.forEach((d) => { d.el.style.setProperty('--px', '0px'); d.top = docTop(d.el); d.h = d.el.offsetHeight; });

  /* ---------- 4. Experience: smooth wave when the sideways ride is not in use ---------- */
  const exp = $('#experience');
  const tl = $('#timeline');
  const roles = tl ? $$(':scope > li', tl) : [];
  const NS = 'http://www.w3.org/2000/svg';
  let wave = null;
  if (tl && roles.length) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'tl-wave'); svg.setAttribute('aria-hidden', 'true');
    wave = { svg, len: 1, H: 1, ys: [], nodes: [], m: 0, a: 0, lam: 1, on: false };
    const xAt = (y) => wave.m + wave.a * Math.sin((y / wave.lam) * Math.PI * 2);
    const riding = () => exp && exp.classList.contains('hx');
    wave.build = () => {
      wave.on = !riding();
      tl.classList.toggle('waved', wave.on);
      if (!wave.on) { svg.remove(); return; }
      const host = tl.parentElement;
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      if (!svg.isConnected) host.insertBefore(svg, tl);
      const w = small() ? 44 : 64;
      wave.m = w / 2; wave.a = small() ? 11 : 17; wave.lam = small() ? 150 : 190;
      wave.H = tl.offsetHeight;
      Object.assign(svg.style, { left: tl.offsetLeft + 'px', top: tl.offsetTop + 'px', width: w + 'px', height: wave.H + 'px' });
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + wave.H);
      let d = 'M ' + xAt(0).toFixed(1) + ' 0';
      for (let y = 4; y <= wave.H; y += 4) d += ' L ' + xAt(y).toFixed(1) + ' ' + y;
      wave.ys = roles.map((li) => li.offsetTop + 16);
      svg.innerHTML = '<path class="track" d="' + d + '"/><path class="glow" d="' + d + '"/><path class="line" d="' + d + '"/>' +
        wave.ys.map((y) => '<circle class="node" cx="' + xAt(y).toFixed(1) + '" cy="' + y + '" r="8"/>').join('') +
        '<circle class="tip" r="5" cx="' + xAt(0).toFixed(1) + '" cy="0"/>';
      wave.line = $('.line', svg); wave.glow = $('.glow', svg); wave.tip = $('.tip', svg); wave.nodes = $$('.node', svg);
      wave.len = wave.line.getTotalLength();
      [wave.line, wave.glow].forEach((p) => { p.style.strokeDasharray = wave.len; });
    };
    wave.update = () => {
      if (wave.on === riding()) wave.build(); // the ride switches on or off with the screen size
      if (!wave.on) return;
      const r = tl.getBoundingClientRect();
      const drawn = still ? wave.H : clamp(window.innerHeight * 0.72 - r.top, 0, wave.H);
      const f = drawn / wave.H;
      [wave.line, wave.glow].forEach((p) => { p.style.strokeDashoffset = (wave.len * (1 - f)).toFixed(1); });
      wave.tip.setAttribute('cx', xAt(drawn).toFixed(1)); wave.tip.setAttribute('cy', drawn.toFixed(1));
      wave.tip.style.opacity = f > 0 && f < 1 ? 1 : 0;
      roles.forEach((li, i) => { const on = drawn >= wave.ys[i]; li.classList.toggle('reached', on); if (wave.nodes[i]) wave.nodes[i].classList.toggle('on', on); });
    };
  }

  /* ---------- 5. Accent themes (picker shown in the preview only) ---------- */
  const ACCENTS = [['', 'Lime', '#c5f23d'], ['ice', 'Ice', '#8fd0ff'], ['ember', 'Ember', '#ff7a3d'], ['violet', 'Violet', '#b49bff'], ['mono', 'Mono', '#f2f2f0']];
  if (root.hasAttribute('data-preview-themes')) {
    const box = document.createElement('div');
    box.className = 'theme-pick'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Accent colour');
    box.innerHTML = '<span>Accent</span>' + ACCENTS.map(([k, n, c]) => '<button type="button" data-k="' + k + '" aria-label="' + n + '" title="' + n + '" style="background:' + c + '"></button>').join('');
    document.body.append(box);
    const mark = () => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String((root.getAttribute('data-accent') || '') === b.dataset.k)));
    $$('button', box).forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.k) root.setAttribute('data-accent', b.dataset.k); else root.removeAttribute('data-accent');
      try { localStorage.setItem('accent-preview', b.dataset.k); } catch (e) { /* storage off */ }
      root.setAttribute('data-theme', root.getAttribute('data-theme')); // repaints the stars and trail in the new colour
      mark();
    }));
    try { const k = localStorage.getItem('accent-preview'); if (k) root.setAttribute('data-accent', k); } catch (e) { /* storage off */ }
    mark();
  }

  /* ---------- Scroll loop ---------- */
  let ticking = false, lastY = window.scrollY;
  const onScroll = () => {
    ticking = false;
    const y = window.scrollY, vh = window.innerHeight;
    scrollV += y - lastY; lastY = y;
    if (intro) { const r = intro.getBoundingClientRect(); introP = clamp(-r.top / Math.max(1, intro.offsetHeight - vh), 0, 1); }
    const k = small() ? 0.6 : 1;
    for (const d of drift) {
      const mid = d.top + d.h / 2 - (y + vh / 2);
      if (Math.abs(mid) > vh * 1.5 + d.h) continue;
      d.el.style.setProperty('--px', (clamp(mid, -vh, vh) * d.k * k).toFixed(1) + 'px');
    }
    if (wave) wave.update();
    setStep(y);
  };
  const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  const relayout = () => { measure(); if (wave) wave.build(); curStep = -1; onScroll(); };
  window.addEventListener('scroll', req, { passive: true });
  let rt2; window.addEventListener('resize', () => { clearTimeout(rt2); rt2 = setTimeout(relayout, 200); });
  window.addEventListener('load', () => setTimeout(relayout, 60));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(relayout, 60));
  relayout();
})();
