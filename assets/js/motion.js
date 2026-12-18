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

  /* ---------- Selected work: the section holds still and scrolling slides the projects across ----------
     Wide screens with a mouse only, and only when the whole section fits on the screen. Phones and
     touch screens keep the ordinary swipe carousel. */
  const work = $('#work');
  const pin = work && $('.work-pin', work);
  const track = $('#cards');
  const topBar = $('.top');
  const pinQ = window.matchMedia('(min-width: 1025px) and (hover: hover) and (pointer: fine)');
  const pinCards = track ? $$('.card', track) : [];
  let pinOn = false, pinStart = 0, pinDist = 1, pinRun = 1, pinHold = 0, pinMax = 0, pinLeft = 0, pinIdx = -1;
  let countB = null, countS = null;
  if (pin && track && pinCards.length > 1 && !still()) {
    const ctrl = $('.car-ctrl', work);
    const c = document.createElement('p');
    c.className = 'pin-count';
    c.setAttribute('aria-hidden', 'true');
    countB = document.createElement('b');
    const of = document.createElement('em');
    of.style.fontStyle = 'normal';
    of.textContent = '/ ' + String(pinCards.length).padStart(2, '0');
    countS = document.createElement('span');
    c.append(countB, of, countS);
    if (ctrl) ctrl.prepend(c);
  }
  const cardTitle = (card) => { const h = $('h3', card); return h ? h.textContent.replace('↗', '').trim() : ''; };
  const setPinIdx = (i) => {
    if (i === pinIdx) return;
    pinIdx = i;
    pinCards.forEach((card, k) => card.classList.toggle('on', k === i));
    if (countB) {
      countB.textContent = String(i + 1).padStart(2, '0');
      countS.textContent = cardTitle(pinCards[i]);
      [countB, countS].forEach((n) => { n.classList.remove('swap'); void n.offsetWidth; n.classList.add('swap'); });
    }
  };
  const unpin = () => {
    if (!pinOn) return;
    pinOn = false;
    work.classList.remove('pinned');
    work.style.removeProperty('--pin-extra');
    work.style.removeProperty('--pin-top');
    pinCards.forEach((card) => card.classList.remove('on'));
    pinIdx = -1;
  };
  const measurePin = () => {
    if (!pin || !track || pinCards.length < 2) return;
    const headH = topBar ? topBar.offsetHeight : 64;
    const vh = window.innerHeight;
    const max = track.scrollWidth - track.clientWidth;
    const ph = pin.offsetHeight;
    if (still() || !pinQ.matches || max < 40 || ph + headH + 24 > vh) { unpin(); return; }
    const top = Math.max(headH + 12, Math.round(headH + (vh - headH - ph) / 2));
    pinMax = max;
    // A short still moment when the section arrives and before it leaves, then about 1.2px of scroll per pixel of slide
    pinHold = Math.round(vh * 0.15);
    pinRun = Math.round(max * 1.2);
    pinDist = pinRun + pinHold * 2;
    work.style.setProperty('--pin-extra', pinDist + 'px');
    work.style.setProperty('--pin-top', top + 'px');
    if (!pinOn) { pinOn = true; pinLeft = track.scrollLeft; work.classList.add('pinned'); }
    // Where the section starts to hold still: its own place in the page, less the gap left for the header
    pinStart = docTop(work) + parseFloat(getComputedStyle(work).paddingTop) - top;
  };
  const pinY = (i) => pinStart + pinHold + (i / (pinCards.length - 1)) * pinRun;
  const goCard = (i, smooth) => {
    i = clamp(i, 0, pinCards.length - 1);
    window.scrollTo({ top: Math.ceil(pinY(i)) + 1, behavior: smooth ? 'smooth' : 'instant' });
  };
  const pinFrame = (y) => {
    if (!pinOn) return;
    const p = clamp((y - pinStart - pinHold) / pinRun, 0, 1);
    const target = p * pinMax;
    pinLeft += (target - pinLeft) * 0.2;
    if (Math.abs(target - pinLeft) < 0.5) pinLeft = target;
    if (Math.abs(track.scrollLeft - pinLeft) > 0.5) track.scrollLeft = pinLeft;
    setPinIdx(Math.round(p * (pinCards.length - 1)));
  };
  if (track) {
    // While pinned, the buttons, arrow keys, mouse drag and sideways trackpad swipes move the page instead,
    // so the projects and the page never pull against each other.
    document.addEventListener('click', (e) => {
      const b = pinOn && e.target.closest && e.target.closest('#prev, #next');
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      goCard(pinIdx + (b.id === 'next' ? 1 : -1), true);
    }, true);
    document.addEventListener('keydown', (e) => {
      if (!pinOn || e.target !== track) return;
      const k = { ArrowRight: pinIdx + 1, ArrowLeft: pinIdx - 1, Home: 0, End: pinCards.length - 1 }[e.key];
      if (k === undefined) return;
      e.preventDefault(); e.stopPropagation();
      goCard(k, true);
    }, true);
    document.addEventListener('pointerdown', (e) => { if (pinOn && track.contains(e.target)) e.stopPropagation(); }, true);
    track.addEventListener('wheel', (e) => {
      if (!pinOn || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      window.scrollBy({ top: e.deltaX, behavior: 'instant' });
    }, { passive: false });
    // Tabbing to a link inside a project brings that project into view
    track.addEventListener('focusin', (e) => {
      if (!pinOn) return;
      const card = e.target.closest('.card');
      const i = pinCards.indexOf(card);
      if (i >= 0 && i !== pinIdx) goCard(i, false);
    });
    pinQ.addEventListener('change', () => measurePin());
  }

  /* ---------- Colour wash: the background gradients travel as the page scrolls ---------- */
  const aura = $$('.aura i');

  /* ---------- Depth: the parts of each layer and each role spread apart away from the middle of the screen
     and come together as it reaches the middle. Layers also glide in from the side. Wide screens only. ---------- */
  const depth = $$('#stages > li, #timeline > li').map((el) => ({ el, kids: [...el.children], slide: !!el.closest('#stages'), top: 0, h: 0, set: false }));

  const measure = () => {
    par.forEach((p) => { p.top = docTop(p.el); p.h = p.el.offsetHeight; });
    bands.forEach((b) => { b.top = docTop(b.el); b.h = b.el.offsetHeight; b.w = b.el.scrollWidth; });
    heroH = hero ? hero.offsetHeight : 1;
    docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (portrait) { portraitTop = docTop(portrait); portraitH = portrait.offsetHeight; }
    depth.forEach((d) => { d.top = docTop(d.el); d.h = d.el.offsetHeight; });
    measurePin();
    docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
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
      // Nothing drifts inside the held-still work section
      if (pinOn && pin.contains(p.el)) { if (p.el.style.translate) p.el.style.translate = ''; continue; }
      // Side-by-side hero columns only: stacked on a phone they would drift into each other
      if (p.wideOnly && !wideQ.matches) { if (p.el.style.translate) p.el.style.translate = ''; continue; }
      const mid = p.top + p.h / 2 - (y + vh / 2);
      if (Math.abs(mid) > vh * 1.6 + p.h) continue;
      p.el.style.translate = '0 ' + (mid * p.speed).toFixed(1) + 'px';
    }
    // Background gradients cross the screen from one corner to the other over the whole page
    if (aura.length) {
      const sp = clamp(y / docH, 0, 1);
      const vw = window.innerWidth;
      aura[0].style.transform = 'translate3d(' + (sp * vw * 0.7).toFixed(1) + 'px,' + (sp * vh * 0.6).toFixed(1) + 'px,0) scale(' + (1 + Math.sin(sp * Math.PI) * 0.25).toFixed(3) + ')';
      if (aura[1]) aura[1].style.transform = 'translate3d(' + (-sp * vw * 0.65).toFixed(1) + 'px,' + (Math.sin(sp * Math.PI * 2) * vh * 0.25).toFixed(1) + 'px,0)';
    }
    // Layers and roles come together as they reach the middle of the screen
    for (const d of depth) {
      if (!wideQ.matches) {
        if (d.set) { d.kids.forEach((k) => { k.style.translate = ''; }); d.el.style.translate = ''; d.set = false; }
        continue;
      }
      const mid = d.top + d.h / 2 - (y + vh / 2);
      if (Math.abs(mid) > vh * 1.3 + d.h) continue;
      const r = clamp(mid / vh, -1, 1);
      const n = d.kids.length;
      d.kids.forEach((k, i) => {
        const f = n > 1 ? i / (n - 1) - 0.5 : 0;
        k.style.translate = '0 ' + (r * f * 56).toFixed(1) + 'px';
      });
      if (d.slide) d.el.style.translate = (r * r * 48).toFixed(1) + 'px 0';
      d.set = true;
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
    pinFrame(y);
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
