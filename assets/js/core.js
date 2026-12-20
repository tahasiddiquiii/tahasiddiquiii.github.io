/* Portfolio v6 "agent core": a 3D network sphere in front of the name that unfolds into the eight layers
   of an agent as you scroll, sideways scroll drift, and the smooth Experience wave.
   It leaves the particle stars and the cursor trail (motion.js) untouched. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const small = () => window.innerWidth < 760;

  // Reads a CSS colour variable as a THREE-friendly hex number
  const cssColor = (name) => {
    const d = document.createElement('i');
    d.style.color = getComputedStyle(root).getPropertyValue(name).trim() || '#c5f23d';
    document.body.appendChild(d);
    const m = (getComputedStyle(d).color.match(/\d+(\.\d+)?/g) || [197, 242, 61]).map(Number);
    d.remove();
    return (m[0] << 16) | (m[1] << 8) | m[2];
  };
  const isLight = () => root.getAttribute('data-theme') === 'light';

  /* ---------- 1. The agent core ---------- */
  const intro = $('#intro');
  const cv = $('#core');
  const lis = $$('#layers li');
  let introP = 0; // 0..1 through the intro
  const THREE = window.THREE;
  let gl = null;
  try { gl = THREE && cv && (cv.getContext('webgl2') || cv.getContext('webgl')) ? true : null; } catch (e) { gl = null; }

  if (intro && cv && THREE && gl) {
    const N = small() ? 240 : 420;
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

    // Points on a sphere, and where each one goes when the core unfolds into eight clusters
    const sphere = [], lined = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), t = i * 2.39996;
      sphere.push(new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r).multiplyScalar(1.75));
      const k = i % 8, a = Math.random() * Math.PI * 2, rr = Math.random() * 0.34;
      lined.push(new THREE.Vector3((k - 3.5) * 0.92 + Math.cos(a) * rr * 0.6, Math.sin(a) * rr + Math.sin(k * 1.3) * 0.22, Math.sin(a * 1.7) * rr));
    }
    const pos = new Float32Array(N * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pmat = new THREE.PointsMaterial({ size: small() ? 0.055 : 0.045, transparent: true, depthWrite: false });
    const pairs = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (sphere[i].distanceTo(sphere[j]) < 0.42 && pairs.length < N * 2.2) pairs.push(i, j);
    const lpos = new Float32Array(pairs.length * 3);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
    const lmat = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
    const grp = new THREE.Group();
    grp.add(new THREE.Points(g, pmat), new THREE.LineSegments(lg, lmat));
    scene.add(grp);

    // Colours follow the site's accent and theme (glow on dark, ink-like on light)
    const paint = () => {
      const c = cssColor('--acc');
      const light = isLight();
      const blend = light ? THREE.NormalBlending : THREE.AdditiveBlending;
      pmat.color.setHex(c); lmat.color.setHex(c);
      pmat.blending = blend; lmat.blending = blend;
      pmat.opacity = light ? 0.9 : 0.95;
      pmat.needsUpdate = true; lmat.needsUpdate = true;
    };
    paint();
    new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

    const size = () => {
      const w = cv.clientWidth || window.innerWidth, h = cv.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.position.z = w < 760 ? 9.6 : 7;
      cam.updateProjectionMatrix();
    };
    size();
    window.addEventListener('resize', size);

    let mx = 0, my = 0, tx = 0, ty = 0;
    window.addEventListener('pointermove', (e) => { tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5; }, { passive: true });

    let visible = true;
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) requestAnimationFrame(frame); }).observe(intro);

    const v = new THREE.Vector3();
    let last = performance.now(), spin = 0;
    function frame(now) {
      if (!visible) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      // Unfolds between 18% and 75% of the way through the intro
      const raw = still ? 0 : clamp((introP - 0.18) / 0.57, 0, 1);
      const e = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
      if (!still) spin += dt * 0.18 * (1 - e);
      const T = Math.PI * 2, home = Math.round(spin / T) * T;
      grp.rotation.y = spin + (home - spin) * e;
      grp.rotation.x = my * 0.5 * (1 - e);
      grp.position.x = mx * 0.6 * (1 - e);
      grp.position.y = (small() ? 0.3 : 0.12) * (1 - e) + e * (small() ? 1.25 : 0.55);
      const squeeze = small() ? 1 - 0.52 * e : 1;
      for (let i = 0; i < N; i++) {
        v.copy(sphere[i]).lerp(lined[i], e);
        if (!still) v.y += Math.sin(now * 0.0012 + i) * 0.015;
        pos[i * 3] = v.x * squeeze; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      }
      for (let k = 0; k < pairs.length; k++) { const s = pairs[k] * 3; lpos[k * 3] = pos[s]; lpos[k * 3 + 1] = pos[s + 1]; lpos[k * 3 + 2] = pos[s + 2]; }
      g.attributes.position.needsUpdate = true; lg.attributes.position.needsUpdate = true;
      lmat.opacity = (isLight() ? 0.35 : 0.22) - 0.1 * e;
      intro.classList.toggle('unfold', e > 0.92);
      const lit = Math.floor(clamp((introP - 0.75) / 0.2, 0, 1) * 8.999);
      lis.forEach((li, i) => li.classList.toggle('on', e > 0.92 && i <= lit));
      renderer.render(scene, cam);
      requestAnimationFrame(frame);
    }
    cv.classList.add('on');
    requestAnimationFrame(frame);
  } else {
    root.classList.add('no-core');
  }

  /* ---------- 2. Sideways drift ---------- */
  // Section titles, cards and rows slide left or right as they pass the middle of the screen
  const tag = (els, k, alt) => els.forEach((el, i) => { if (!el.hasAttribute('data-px')) el.setAttribute('data-px', String(alt && i % 2 ? -k : k)); });
  if (!still) {
    tag($$('main .head').filter((h) => !h.closest('.pipe-stick')), 0.12, true);
    tag($$('#proof .stats li'), 0.05, true);
    tag($$('#cases .case'), 0.05, true);
    tag($$('#steps > li'), 0.04, true);
    tag($$('#panels .panel'), 0.04, true);
    tag($$('#stack .core li'), 0.06, true);
    tag($$('#education li'), 0.06, true);
    tag($$('.match-card, .contact-card'), -0.04, false);
  }
  const drift = $$('[data-px]').map((el) => ({ el, k: Number(el.dataset.px) || 0, top: 0, h: 0 }));
  const docTop = (el) => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
  const measure = () => drift.forEach((d) => { d.el.style.setProperty('--px', '0px'); d.top = docTop(d.el); d.h = d.el.offsetHeight; });

  /* ---------- 3. Experience: the smooth wave ---------- */
  const tl = $('#timeline');
  const roles = tl ? $$(':scope > li', tl) : [];
  const NS = 'http://www.w3.org/2000/svg';
  let wave = null;
  if (tl && roles.length) {
    tl.classList.add('waved');
    const host = tl.parentElement;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'tl-wave'); svg.setAttribute('aria-hidden', 'true');
    host.insertBefore(svg, tl);
    wave = { svg, len: 1, H: 1, ys: [], line: null, glow: null, tip: null, nodes: [], m: 0, a: 0, lam: 1 };
    const xAt = (y) => wave.m + wave.a * Math.sin((y / wave.lam) * Math.PI * 2);
    wave.build = () => {
      const w = small() ? 44 : 64;
      wave.m = w / 2; wave.a = small() ? 11 : 17; wave.lam = small() ? 150 : 190;
      wave.H = tl.offsetHeight;
      svg.style.left = (tl.offsetLeft) + 'px';
      svg.style.top = tl.offsetTop + 'px';
      svg.style.width = w + 'px';
      svg.style.height = wave.H + 'px';
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + wave.H);
      // A sampled sine: every turn is round, never a sharp point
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
      const r = tl.getBoundingClientRect();
      const drawn = still ? wave.H : clamp(window.innerHeight * 0.72 - r.top, 0, wave.H);
      const f = drawn / wave.H;
      [wave.line, wave.glow].forEach((p) => { p.style.strokeDashoffset = (wave.len * (1 - f)).toFixed(1); });
      wave.tip.setAttribute('cx', xAt(drawn).toFixed(1)); wave.tip.setAttribute('cy', drawn.toFixed(1));
      wave.tip.style.opacity = f > 0 && f < 1 ? 1 : 0;
      roles.forEach((li, i) => { const on = drawn >= wave.ys[i]; li.classList.toggle('reached', on); wave.nodes[i] && wave.nodes[i].classList.toggle('on', on); });
    };
  }

  /* ---------- Scroll loop ---------- */
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = window.scrollY, vh = window.innerHeight;
    if (intro) { const r = intro.getBoundingClientRect(); introP = clamp(-r.top / Math.max(1, intro.offsetHeight - vh), 0, 1); }
    const k = small() ? 0.6 : 1;
    for (const d of drift) {
      const mid = d.top + d.h / 2 - (y + vh / 2);
      if (Math.abs(mid) > vh * 1.5 + d.h) continue;
      d.el.style.setProperty('--px', (clamp(mid, -vh, vh) * d.k * k).toFixed(1) + 'px');
    }
    if (wave) wave.update();
  };
  const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  const relayout = () => { measure(); if (wave) wave.build(); onScroll(); };
  window.addEventListener('scroll', req, { passive: true });
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(relayout, 150); });
  window.addEventListener('load', relayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  relayout();
})();
