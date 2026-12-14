/* Portfolio v4 motion layer: particle network with light trails, parallax depth,
   kinetic type, a typewriter line and scroll-driven bands.
   It only adds to the page. Delete this file, motion.css and the "motion" hooks in index.html
   to get the v3 site back. Visitors who ask for reduced motion get a still page. */
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const motionQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => motionQ.matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  if (!still()) root.classList.add('motion');

  /* ---------- Text splitting (real text stays for screen readers) ---------- */
  const h1 = $('.hero h1');
  if (h1 && !still()) {
    const text = h1.textContent.trim();
    const sr = document.createElement('span');
    sr.className = 'sr';
    sr.textContent = text;
    const kin = document.createElement('span');
    kin.className = 'kin';
    kin.setAttribute('aria-hidden', 'true');
    let i = 0;
    text.split(' ').forEach((word, wi) => {
      if (wi) { kin.appendChild(document.createTextNode(' ')); i++; }
      const w = document.createElement('span');
      w.className = 'w';
      [...word].forEach((c) => {
        const s = document.createElement('span');
        s.className = 'ch';
        s.style.setProperty('--i', i++);
        s.textContent = c;
        w.appendChild(s);
      });
      kin.appendChild(w);
    });
    h1.textContent = '';
    h1.append(sr, kin);
  }
  const letters = $$('.hero h1 .kin .ch');
  // Once a letter has landed, drop its intro animation so scrolling can move and fade it
  letters.forEach((l) => l.addEventListener('animationend', () => { l.style.animation = 'none'; }, { once: true }));

  // Section titles: wrap each word so it can rise out of a mask
  const titles = $$('.head h2, .contact h2');
  if (!still()) {
    titles.forEach((h) => {
      const words = h.textContent.trim().split(/\s+/);
      h.textContent = '';
      words.forEach((word, k) => {
        const w = document.createElement('span');
        w.className = 'w';
        const wi = document.createElement('span');
        wi.className = 'wi';
        wi.style.setProperty('--i', k);
        wi.textContent = word;
        w.appendChild(wi);
        h.appendChild(w);
        if (k < words.length - 1) h.appendChild(document.createTextNode(' '));
      });
      h.classList.add('split');
    });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        // Also show titles already above the screen (a reload halfway down the page)
        entries.forEach((en) => { if (en.isIntersecting || en.boundingClientRect.bottom < 0) { en.target.classList.add('words-in'); io.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -12% 0px' });
      titles.forEach((h) => io.observe(h));
    } else titles.forEach((h) => h.classList.add('words-in'));
  }

  /* ---------- Typewriter ---------- */
  const tw = $('.typer .tw');
  if (tw) {
    const phrases = (tw.dataset.phrases || '').split('|').filter(Boolean);
    if (still() || !phrases.length) tw.textContent = phrases[0] || '';
    else {
      let p = 0, n = 0, del = false, visible = true;
      new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(tw);
      const step = () => {
        const full = phrases[p];
        let wait = del ? 28 : 48 + Math.random() * 50;
        if (!visible || document.hidden) wait = 400;
        else if (!del) {
          n++;
          if (n >= full.length) { n = full.length; del = true; wait = 1900; }
        } else {
          n--;
          if (n <= 0) { n = 0; del = false; p = (p + 1) % phrases.length; wait = 380; }
        }
        tw.textContent = full.slice(0, n);
        setTimeout(step, wait);
      };
      setTimeout(step, 1100);
    }
  }

  /* ---------- Particle network + light trails (canvas) ---------- */
  const cv = $('#fx');
  const ctx = cv && cv.getContext && cv.getContext('2d');
  let W = 0, H = 0, DPR = 1, pts = [], comets = [], trail = [];
  let col = { acc: '197,242,61', ink: '236,238,240', light: false };
  const readColors = () => {
    const cs = getComputedStyle(root);
    const toRGB = (v) => {
      const d = document.createElement('i');
      d.style.color = v;
      document.body.appendChild(d);
      const c = getComputedStyle(d).color.match(/\d+(\.\d+)?/g) || [0, 0, 0];
      d.remove();
      return c.slice(0, 3).join(',');
    };
    col = { acc: toRGB(cs.getPropertyValue('--acc').trim()), ink: toRGB(cs.getPropertyValue('--ink').trim()), light: root.getAttribute('data-theme') === 'light' };
  };
  const seed = () => {
    const small = W < 700;
    const n = Math.round(clamp((W * H) / (small ? 15000 : 17000), small ? 26 : 40, small ? 46 : 96));
    pts = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H * 1.4,
      vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22,
      z: 0.35 + Math.random() * 0.65, r: 0.8 + Math.random() * 1.6,
    }));
    comets = Array.from({ length: small ? 3 : 6 }, () => newComet());
  };
  function newComet() {
    return { a: Math.floor(Math.random() * Math.max(1, pts.length)), b: -1, t: 0, sp: 0.008 + Math.random() * 0.012, hist: [] };
  }
  const resize = () => {
    if (!ctx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    // iOS changes the height as the address bar hides; only reseed on a real width change.
    const reseed = Math.abs(w - W) > 40 || !pts.length;
    W = w; H = h;
    DPR = Math.min(window.devicePixelRatio || 1, W < 700 ? 1.5 : 2);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (reseed) seed();
  };
  // Screen position of a particle: deeper particles move less as the page scrolls (parallax)
  const span = () => H * 1.4;
  const sy = (p, scroll) => {
    const s = span();
    let y = (p.y - scroll * p.z * 0.35) % s;
    if (y < 0) y += s;
    return y - H * 0.2;
  };
  let pointer = { x: -9999, y: -9999, on: false };
  let energy = 0; // grows with scroll speed, makes the trails run faster and brighter

  const draw = (scroll, dt, animate) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    const light = col.light;
    const maxD = W < 700 ? 110 : 140;
    const maxD2 = maxD * maxD;
    const P = pts.length;
    const X = new Float32Array(P), Y = new Float32Array(P);
    for (let i = 0; i < P; i++) {
      const p = pts[i];
      if (animate) {
        p.x += p.vx * dt * (1 + energy * 2);
        p.y += p.vy * dt * (1 + energy * 2);
        if (p.x < -20) p.x = W + 20; else if (p.x > W + 20) p.x = -20;
        const s = span();
        if (p.y < 0) p.y += s; else if (p.y > s) p.y -= s;
      }
      let x = p.x, y = sy(p, scroll);
      if (pointer.on) {
        const dx = x - pointer.x, dy = y - pointer.y, d2 = dx * dx + dy * dy;
        if (d2 < 140 * 140 && d2 > 1) { const f = (1 - Math.sqrt(d2) / 140) * 18; const d = Math.sqrt(d2); x += (dx / d) * f; y += (dy / d) * f; }
      }
      X[i] = x; Y[i] = y;
    }
    // Lines
    const lineA = light ? 0.22 : 0.18;
    ctx.lineWidth = 1;
    for (let i = 0; i < P; i++) {
      for (let j = i + 1; j < P; j++) {
        const dx = X[i] - X[j], dy = Y[i] - Y[j], d2 = dx * dx + dy * dy;
        if (d2 < maxD2) {
          const a = (1 - d2 / maxD2) * lineA * Math.min(pts[i].z, pts[j].z);
          ctx.strokeStyle = 'rgba(' + col.ink + ',' + a.toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(X[i], Y[i]); ctx.lineTo(X[j], Y[j]); ctx.stroke();
        }
      }
    }
    // Nodes
    for (let i = 0; i < P; i++) {
      const p = pts[i];
      ctx.fillStyle = 'rgba(' + (i % 5 === 0 ? col.acc : col.ink) + ',' + (light ? 0.5 : 0.55) * p.z + ')';
      ctx.beginPath(); ctx.arc(X[i], Y[i], p.r * p.z, 0, 6.283); ctx.fill();
    }
    // Light trails: comets that run along the network, hopping from node to node
    if (!light) ctx.globalCompositeOperation = 'lighter';
    for (const c of comets) {
      if (c.b < 0 || c.b >= P || c.a >= P) {
        // pick the nearest unvisited neighbour of a
        if (c.a >= P) c.a = 0;
        let best = -1, bd = Infinity;
        for (let j = 0; j < P; j++) {
          if (j === c.a || j === c.prev) continue;
          const dx = X[c.a] - X[j], dy = Y[c.a] - Y[j], d2 = dx * dx + dy * dy;
          if (d2 < maxD2 * 1.6 && d2 < bd && Math.random() > 0.25) { bd = d2; best = j; }
        }
        if (best < 0) { c.a = Math.floor(Math.random() * P); c.hist = []; continue; }
        c.b = best; c.t = 0;
      }
      if (animate) c.t += c.sp * dt * (1 + energy * 4);
      if (c.t >= 1) { c.prev = c.a; c.a = c.b; c.b = -1; c.t = 1; }
      const a = Math.min(c.a, P - 1), b = c.b < 0 ? a : c.b;
      const hx = X[a] + (X[b] - X[a]) * Math.min(1, c.t);
      const hy = Y[a] + (Y[b] - Y[a]) * Math.min(1, c.t);
      c.hist.push(hx, hy);
      if (c.hist.length > 56) c.hist.splice(0, c.hist.length - 56);
      const L = c.hist.length / 2;
      for (let k = 1; k < L; k++) {
        const f = k / L;
        const jump = Math.abs(c.hist[k * 2] - c.hist[k * 2 - 2]) + Math.abs(c.hist[k * 2 + 1] - c.hist[k * 2 - 1]);
        if (jump > 60) continue; // skip the jump when a particle wraps around the screen
        ctx.strokeStyle = 'rgba(' + col.acc + ',' + (f * (light ? 0.7 : 0.9)).toFixed(3) + ')';
        ctx.lineWidth = 0.6 + f * 2.2;
        ctx.beginPath(); ctx.moveTo(c.hist[k * 2 - 2], c.hist[k * 2 - 1]); ctx.lineTo(c.hist[k * 2], c.hist[k * 2 + 1]); ctx.stroke();
      }
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 10);
      g.addColorStop(0, 'rgba(' + col.acc + ',' + (light ? 0.6 : 0.85) + ')');
      g.addColorStop(1, 'rgba(' + col.acc + ',0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(hx, hy, 10, 0, 6.283); ctx.fill();
    }
    // Pointer light trail (mouse only)
    if (trail.length > 1) {
      for (let k = 1; k < trail.length; k++) {
        const f = k / trail.length;
        ctx.strokeStyle = 'rgba(' + col.acc + ',' + (f * 0.55 * trail[k].a).toFixed(3) + ')';
        ctx.lineWidth = f * 5;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(trail[k - 1].x, trail[k - 1].y); ctx.lineTo(trail[k].x, trail[k].y); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  if (ctx) {
    readColors();
    resize();
    window.addEventListener('resize', resize, { passive: true });
    new MutationObserver(() => { readColors(); if (still()) draw(window.scrollY, 0, false); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    if (fine) {
      window.addEventListener('pointermove', (e) => {
        pointer = { x: e.clientX, y: e.clientY, on: true };
        trail.push({ x: e.clientX, y: e.clientY, a: 1 });
        if (trail.length > 26) trail.shift();
      }, { passive: true });
      document.addEventListener('pointerleave', () => { pointer.on = false; });
    }
    requestAnimationFrame(() => cv.classList.add('on'));
    if (still()) draw(window.scrollY, 0, false);
  }

  /* ---------- Parallax + scroll-driven pieces ---------- */
  const par = $$('[data-speed]').map((el) => ({ el, speed: Number(el.dataset.speed) || 0, wideOnly: el.hasAttribute('data-wide-only'), top: 0, h: 0 }));
  const wideQ = window.matchMedia('(min-width: 1025px)');
  const bands = $$('.k-row').map((el) => ({ el, dir: Number(el.dataset.dir) || 1, top: 0, h: 0 }));
  const bar = $('.scroll-progress i');
  const hero = $('.hero');
  const portrait = $('.contact-card .portrait');
  const marquee = $('.marquee');
  const skews = $$('.k-row .skew');
  const docTop = (el) => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
  let heroH = 1, docH = 1, portraitTop = 0, portraitH = 1;
  const measure = () => {
    par.forEach((p) => { p.top = docTop(p.el); p.h = p.el.offsetHeight; });
    bands.forEach((b) => { b.top = docTop(b.el); b.h = b.el.offsetHeight; b.w = b.el.scrollWidth; });
    heroH = hero ? hero.offsetHeight : 1;
    docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (portrait) { portraitTop = docTop(portrait); portraitH = portrait.offsetHeight; }
  };
  measure();
  window.addEventListener('load', measure);
  window.addEventListener('resize', measure, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  if ('ResizeObserver' in window) { let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(measure, 120); }).observe(document.body); }

  let lastY = -1, vel = 0, skew = 0;
  const applyScroll = (y) => {
    const vh = window.innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + clamp(y / docH, 0, 1).toFixed(4) + ')';
    if (still()) return;
    // Layered parallax: each element drifts relative to the centre of the screen
    for (const p of par) {
      // Side-by-side hero columns only: stacked on a phone they would drift into each other
      if (p.wideOnly && !wideQ.matches) { if (p.el.style.translate) p.el.style.translate = ''; continue; }
      const mid = p.top + p.h / 2 - (y + vh / 2);
      if (Math.abs(mid) > vh * 1.6 + p.h) continue;
      p.el.style.translate = '0 ' + (mid * p.speed).toFixed(1) + 'px';
    }
    // Hero letters peel apart as you scroll past the name
    const hp = clamp(y / (heroH * 0.75), 0, 1);
    if (letters.length && hp < 1.01) {
      letters.forEach((l, i) => {
        const wave = Math.sin(i * 1.7) * 0.5 + 0.5;
        l.style.translate = '0 ' + (-hp * (30 + wave * 70)).toFixed(1) + 'px';
        l.style.opacity = (1 - hp * (0.5 + wave * 0.5)).toFixed(3);
      });
    }
    // Big type bands slide sideways as they cross the screen
    for (const b of bands) {
      const prog = clamp((y + vh - b.top) / (vh + b.h), -0.1, 1.1);
      const travel = Math.max(0, (b.w || 0) - window.innerWidth) * 0.5 + window.innerWidth * 0.25;
      const x = b.dir > 0 ? -prog * travel : -travel + prog * travel;
      b.el.style.translate = x.toFixed(1) + 'px 0';
    }
    // Portrait opens up like a shutter
    if (portrait) {
      const pp = clamp((y + vh - portraitTop) / (vh * 0.6), 0, 1);
      portrait.style.setProperty('--clip', ((1 - pp) * 60).toFixed(1) + '%');
      portrait.style.scale = (1.08 - pp * 0.08).toFixed(3);
    }
  };

  let lastT = performance.now();
  const frame = (t) => {
    const dt = Math.min(48, t - lastT) / 16.67;
    lastT = t;
    const y = window.scrollY;
    const dy = lastY < 0 ? 0 : y - lastY;
    vel = vel * 0.85 + dy * 0.15;
    energy = clamp(Math.abs(vel) / 30, 0, 1);
    if (y !== lastY) { applyScroll(y); lastY = y; }
    const target = clamp(vel * 0.35, -10, 10);
    if (Math.abs(target - skew) > 0.05) {
      skew += (target - skew) * 0.2;
      const s = skew.toFixed(2) + 'deg';
      if (marquee) marquee.style.setProperty('--skew', s);
      skews.forEach((k) => k.style.setProperty('--skew', s));
    }
    for (let k = trail.length - 1; k >= 0; k--) { trail[k].a -= 0.04 * dt; if (trail[k].a <= 0) trail.splice(k, 1); }
    if (!document.hidden) draw(y, dt, true);
    requestAnimationFrame(frame);
  };
  if (still()) {
    applyScroll(window.scrollY);
    window.addEventListener('scroll', () => applyScroll(window.scrollY), { passive: true });
  } else requestAnimationFrame(frame);

  // If someone turns reduced motion on mid-visit, reload into the still page.
  motionQ.addEventListener('change', () => location.reload());
}
