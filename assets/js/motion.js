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
  // Pinned sideways rides (Selected work, Experience) are switched off: every section scrolls the normal way,
  // so recruiters can skim. Set to true to bring the rides back.
  const RIDES = false;
  // The Experience ride (vertical scroll slides the roles sideways along the wave) is on.
  const EXP_RIDE = true;
  if (!still()) root.classList.add('motion');
  // Touch screens get the same scroll rides as a desktop, tuned for swipes
  if (!fine) root.classList.add('touch-rides');
  // On a phone the browser bar slides in and out while scrolling and changes the screen height a little.
  // Pinned sections measure against the smaller height seen at this width, so they never jump mid-scroll.
  let sW = window.innerWidth, sVH = window.innerHeight;
  const vhOf = () => {
    if (fine) return window.innerHeight;
    const h = window.innerHeight;
    if (Math.abs(window.innerWidth - sW) > 40) { sW = window.innerWidth; sVH = h; }
    else if (h > sVH * 0.75) sVH = Math.min(sVH, h);
    return sVH;
  };
  // On a touch screen a sideways swipe over a pinned row moves the page instead, so it carries the row along
  const swipeScrolls = (el, active) => {
    let sx = 0, sy = 0, lx = 0, mode = 0;
    el.addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = lx = t.clientX; sy = t.clientY; mode = 0; }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (!active() || e.touches.length > 1) return;
      const t = e.touches[0];
      if (!mode) {
        const dx = Math.abs(t.clientX - sx), dy = Math.abs(t.clientY - sy);
        if (dx < 8 && dy < 8) return;
        mode = dx > dy ? 1 : 2;
      }
      if (mode === 1) window.scrollBy({ top: (lx - t.clientX) * 1.3, behavior: 'instant' });
      lx = t.clientX;
    }, { passive: true });
  };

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
  // Once a letter has landed, drop its intro animation
  letters.forEach((l) => l.addEventListener('animationend', () => { l.style.animation = 'none'; }, { once: true }));
  // The letters drop in when the name comes into view (the intro sits above it), not on page load
  const heroEl = $('.hero');
  if (heroEl) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { heroEl.classList.add('named'); io.disconnect(); } }), { threshold: 0.25 });
      io.observe(heroEl);
    } else heroEl.classList.add('named');
  }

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
      }, { rootMargin: '0px 0px 10% 0px' });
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
    const n = Math.round(clamp((W * H) / (small ? 24000 : 26000), small ? 16 : 26, small ? 28 : 60));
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
    const lineA = light ? 0.17 : 0.1; // light theme: a touch stronger so the network shows on white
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
      ctx.fillStyle = 'rgba(' + (i % 5 === 0 ? col.acc : col.ink) + ',' + (light ? 0.68 : 0.55) * p.z + ')';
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
  if (RIDES && pin && track && pinCards.length > 1 && !still()) {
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
    if (!RIDES) return;
    if (!pin || !track || pinCards.length < 2) return;
    const headH = topBar ? topBar.offsetHeight : 64;
    const vh = vhOf();
    // Measure in the pinned layout (a phone tightens the cards when pinned), then drop it again if it doesn't fit
    const was = pinOn;
    if (!was) work.classList.add('pinned');
    const max = track.scrollWidth - track.clientWidth;
    const ph = pin.offsetHeight;
    if (still() || max < 40 || ph + headH + 16 > vh) { if (!was) work.classList.remove('pinned'); unpin(); return; }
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
    swipeScrolls(track, () => pinOn);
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

  /* ---------- Experience: the section holds still and scrolling down carries the roles sideways.
     A wave line draws itself through each role, bends toward the mouse and leaves a fading wTrail.
     Wide screens with a mouse only, and only when it fits the screen; otherwise the roles stay a list. ---------- */
  const exp = $('#experience');
  const expGrid = exp && $('.exp-grid', exp);
  const tl = $('#timeline');
  const roles = tl ? $$(':scope > li', tl) : [];
  let lastY = -1;
  const SVGNS = 'http://www.w3.org/2000/svg';
  let hxLane = 64, hxOn = false, hxStart = 0, hxHold = 0, hxRun = 1, hxMax = 0, hxShift = 0, hxH = 0, hxW = 0, hxVW = 0, hxIdx = -1;
  let view = null, wave = null, wBase = null, wGlow = null, wDraw = null, wHead = null, wHalo = null;
  const nodes = [], wTrail = [], trailDots = [];
  const ptr = { on: false, x: 0, y: 0, li: null, nx: 0, ny: 0 };
  const tilt = [];
  let ends = [];
  if (EXP_RIDE && expGrid && tl && roles.length > 1 && !still()) {
    view = document.createElement('div');
    view.className = 'exp-view';
    tl.before(view);
    view.append(tl);
    wave = document.createElementNS(SVGNS, 'svg');
    wave.setAttribute('class', 'exp-wave');
    wave.setAttribute('aria-hidden', 'true');
    const mk = (tag, cls, parent) => { const n = document.createElementNS(SVGNS, tag); if (cls) n.setAttribute('class', cls); (parent || wave).append(n); return n; };
    wBase = mk('path', 'w-base');
    wGlow = mk('path', 'w-glow');
    wDraw = mk('path', 'w-draw');
    roles.forEach((li) => {
      const stem = mk('line', 'w-stem');
      const dot = mk('circle', 'w-node');
      dot.setAttribute('r', '7');
      nodes.push({ li, stem, dot, x: 0, y: 0, cardY: 0, oy: 0 });
      const m = ($('.when', li) || li).textContent.match(/(19|20)\d\d/);
      const yr = document.createElement('span');
      yr.className = 'exp-year';
      yr.setAttribute('aria-hidden', 'true');
      yr.textContent = m ? m[0] : '';
      li.append(yr);
      $$('ul > li', li).forEach((b, j) => b.style.setProperty('--j', j));
    });
    const tg = mk('g', 'w-wTrail');
    for (let k = 0; k < 18; k++) { const c = mk('circle', '', tg); trailDots.push(c); }
    wHalo = mk('circle', 'w-halo');
    wHalo.setAttribute('r', '22');
    wHead = mk('circle', 'w-head');
    wHead.setAttribute('r', '8');
    view.prepend(wave);
    view.addEventListener('pointermove', (e) => {
      if (!hxOn || e.pointerType !== 'mouse') return;
      const r = view.getBoundingClientRect();
      ptr.on = true; ptr.x = e.clientX - r.left + hxShift; ptr.y = e.clientY - r.top;
      // The role under the mouse tips toward it
      const li = e.target.closest && e.target.closest('#timeline > li');
      ptr.li = li || null;
      if (li) { const b = li.getBoundingClientRect(); ptr.nx = ((e.clientX - b.left) / b.width) * 2 - 1; ptr.ny = ((e.clientY - b.top) / b.height) * 2 - 1; }
    });
    view.addEventListener('pointerleave', () => { ptr.on = false; ptr.li = null; });
    swipeScrolls(view, () => hxOn);
    view.addEventListener('wheel', (e) => {
      if (!hxOn || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      window.scrollBy({ top: e.deltaX, behavior: 'instant' });
    }, { passive: false });
  }
  roles.forEach(() => tilt.push({ x: 0, y: 0 }));
  const roleKids = roles.map((li) => [...li.children].filter((k) => !k.classList.contains('exp-year')));
  const unHx = () => {
    if (!hxOn) return;
    hxOn = false;
    exp.classList.remove('hx');
    ['--hx-extra', '--hx-top', '--hx-h', '--hx-pl', '--hx-pr', '--hx-lane'].forEach((v) => exp.style.removeProperty(v));
    tl.style.transform = '';
    if (wave) wave.style.transform = '';
    roles.forEach((li, i) => {
      li.classList.remove('on');
      li.style.rotate = '';
      li.style.scale = '';
      li.style.removeProperty('--v');
      roleKids[i].forEach((k) => { k.style.translate = ''; });
      const yr = $('.exp-year', li); if (yr) yr.style.translate = '';
    });
    hxIdx = -1;
    lastY = -1;
  };
  const measureHx = () => {
    if (!view) return;
    const headH = topBar ? topBar.offsetHeight : 64;
    const vh = vhOf();
    if (still()) { unHx(); return; }
    const was = hxOn;
    exp.classList.add('hx');
    const vr = view.getBoundingClientRect();
    const head = $('.head', exp);
    const pl = Math.max(24, Math.round((head ? head.getBoundingClientRect().left : 24) - vr.left));
    exp.style.setProperty('--hx-pl', pl + 'px');
    exp.style.setProperty('--hx-pr', pl + 'px');
    exp.style.setProperty('--hx-h', 'auto');
    // Phones get narrower roles and closer wave lanes so the ride fits the screen
    hxLane = view.clientWidth < 700 ? 40 : 64;
    exp.style.setProperty('--hx-lane', hxLane + 'px');
    const cardH = Math.max(...roles.map((li) => li.offsetHeight));
    hxH = cardH + 2 * hxLane + 8;
    exp.style.setProperty('--hx-h', hxH + 'px');
    const gh = expGrid.offsetHeight;
    hxVW = view.clientWidth;
    hxW = tl.scrollWidth;
    hxMax = Math.max(0, hxW - hxVW);
    if (gh + headH + 16 > vh || hxMax < 40) { hxOn = true; unHx(); if (!was) exp.classList.remove('hx'); return; }
    hxOn = true;
    const top = Math.max(headH + 12, Math.round(headH + (vh - headH - gh) / 2));
    hxHold = Math.round(vh * 0.12);
    hxRun = Math.round(hxMax * 1.4);
    exp.style.setProperty('--hx-extra', (hxRun + hxHold * 2) + 'px');
    exp.style.setProperty('--hx-top', top + 'px');
    hxStart = docTop(exp) + parseFloat(getComputedStyle(exp).paddingTop) - top;
    wave.setAttribute('width', hxW);
    wave.setAttribute('height', hxH);
    wave.setAttribute('viewBox', '0 0 ' + hxW + ' ' + hxH);
    nodes.forEach((n, i) => {
      const up = i % 2 === 0;
      n.x = n.li.offsetLeft + (hxLane < 64 ? 24 : 40);
      n.y = up ? hxLane * 0.4 : hxH - hxLane * 0.4;
      n.cardY = up ? hxLane : hxH - hxLane;
    });
    const mid = hxH / 2;
    ends = [{ x: Math.max(0, nodes[0].x - pl - 40), y: mid }, { x: hxW - 10, y: mid }];
    if (!was) hxShift = clamp(window.scrollY - hxStart - hxHold, 0, hxRun) / hxRun * hxMax;
    lastY = -1;
  };
  // One cubic segment per pair of points; the curve leaves and enters each point level, so it reads as a wave
  const wavePts = () => [ends[0], ...nodes.map((n) => ({ x: n.x, y: n.y + n.oy })), ends[1]];
  const segBez = (a, b) => { const dx = (b.x - a.x) * 0.5; return [a, { x: a.x + dx, y: a.y }, { x: b.x - dx, y: b.y }, b]; };
  const lerpP = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const bezAt = (c, t) => { const a = lerpP(c[0], c[1], t), b = lerpP(c[1], c[2], t), d = lerpP(c[2], c[3], t), e = lerpP(a, b, t), f = lerpP(b, d, t); return { p: lerpP(e, f, t), first: [c[0], a, e, lerpP(e, f, t)] }; };
  const pathTo = (pts, X) => {
    let d = 'M' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
    let head = pts[0];
    for (let i = 0; i < pts.length - 1; i++) {
      const c = segBez(pts[i], pts[i + 1]);
      if (X >= c[3].x) {
        d += 'C' + c[1].x.toFixed(1) + ' ' + c[1].y.toFixed(1) + ' ' + c[2].x.toFixed(1) + ' ' + c[2].y.toFixed(1) + ' ' + c[3].x.toFixed(1) + ' ' + c[3].y.toFixed(1);
        head = c[3];
        continue;
      }
      if (X <= c[0].x) break;
      // x grows steadily along each segment, so halving finds the point where the drawn line ends
      let lo = 0, hi = 1;
      for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; if (bezAt(c, m).p.x < X) lo = m; else hi = m; }
      const cut = bezAt(c, lo).first;
      d += 'C' + cut[1].x.toFixed(1) + ' ' + cut[1].y.toFixed(1) + ' ' + cut[2].x.toFixed(1) + ' ' + cut[2].y.toFixed(1) + ' ' + cut[3].x.toFixed(1) + ' ' + cut[3].y.toFixed(1);
      head = cut[3];
      break;
    }
    return { d, head };
  };
  let hxIdle = 0;
  const hxFrame = (y) => {
    if (!hxOn) return;
    const p = clamp((y - hxStart - hxHold) / hxRun, 0, 1);
    const target = p * hxMax;
    const moving = Math.abs(target - hxShift) > 0.3;
    hxShift += (target - hxShift) * 0.16;
    if (!moving) hxShift = target;
    // The wave leans toward the mouse near the pointer and settles back when it leaves
    let bend = false;
    nodes.forEach((n) => {
      const want = ptr.on ? clamp((ptr.y - n.y) * 0.4 * Math.exp(-(((n.x - ptr.x) / 220) ** 2)), -56, 56) : 0;
      n.oy += (want - n.oy) * 0.12;
      if (Math.abs(want - n.oy) > 0.2) bend = true;
    });
    const sp = hxMax ? hxShift / hxMax : 0;
    const headX = clamp(hxShift + hxVW * (0.16 + 0.68 * sp), ends[0].x, ends[1].x);
    let tilting = false;
    roles.forEach((li, i) => {
      const t = tilt[i];
      const hx = ptr.li === li ? ptr.nx : 0, hy = ptr.li === li ? ptr.ny : 0;
      t.x += (hx - t.x) * 0.12; t.y += (hy - t.y) * 0.12;
      if (Math.abs(hx - t.x) > 0.005 || Math.abs(hy - t.y) > 0.005) tilting = true;
      const deg = Math.hypot(t.x, t.y) * 3;
      li.style.rotate = deg < 0.05 ? '' : (-t.y).toFixed(3) + ' ' + t.x.toFixed(3) + ' 0 ' + deg.toFixed(2) + 'deg';
    });
    const busy = moving || bend || tilting || ptr.on || wTrail.length && (Math.abs(wTrail[0].x - headX) > 0.5);
    if (!busy && hxIdle > 30) return;
    hxIdle = busy ? 0 : hxIdle + 1;
    const pts = wavePts();
    const full = pathTo(pts, Infinity).d;
    const drawn = pathTo(pts, headX);
    wBase.setAttribute('d', full);
    wDraw.setAttribute('d', drawn.d);
    wGlow.setAttribute('d', drawn.d);
    const tf = 'translate3d(' + (-hxShift).toFixed(1) + 'px,0,0)';
    tl.style.transform = tf;
    wave.style.transform = tf;
    wHead.setAttribute('cx', drawn.head.x.toFixed(1)); wHead.setAttribute('cy', drawn.head.y.toFixed(1));
    wHalo.setAttribute('cx', drawn.head.x.toFixed(1)); wHalo.setAttribute('cy', drawn.head.y.toFixed(1));
    // Trail: the last places the head has been, fading out behind it
    wTrail.unshift({ x: drawn.head.x, y: drawn.head.y });
    if (wTrail.length > trailDots.length) wTrail.length = trailDots.length;
    trailDots.forEach((c, k) => {
      const t = wTrail[k];
      if (!t) { c.setAttribute('r', '0'); return; }
      const far = Math.hypot(t.x - drawn.head.x, t.y - drawn.head.y);
      c.setAttribute('cx', t.x.toFixed(1)); c.setAttribute('cy', t.y.toFixed(1));
      c.setAttribute('r', Math.max(0, 5 - k * 0.26).toFixed(2));
      c.setAttribute('opacity', far < 1 ? '0' : (0.5 * (1 - k / trailDots.length)).toFixed(3));
    });
    let idx = 0;
    nodes.forEach((n, i) => {
      const ny = n.y + n.oy;
      n.stem.setAttribute('x1', n.x); n.stem.setAttribute('x2', n.x);
      n.stem.setAttribute('y1', ny.toFixed(1)); n.stem.setAttribute('y2', n.cardY);
      n.dot.setAttribute('cx', n.x); n.dot.setAttribute('cy', ny.toFixed(1));
      const on = n.x <= headX;
      n.dot.classList.toggle('on', on);
      n.stem.classList.toggle('on', on);
      if (on) idx = i;
      // Reveal: a role waits small and faint, grows to full size as the wave reaches it, then eases back a little once the wave moves on
      const d = headX - n.x, A = hxVW * 0.3;
      const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
      const v = d < 0 ? ease((d + A) / A) : 1 - 0.35 * ease((d - hxVW * 0.18) / A);
      n.li.style.setProperty('--v', v.toFixed(3));
      const lo = hxLane < 64 ? 0.74 : 0.6;
      n.li.style.scale = (lo + (1 - lo) * v).toFixed(4);
      n.dot.setAttribute('r', (7 + 5 * Math.max(0, 1 - Math.abs(d) / (hxVW * 0.12))).toFixed(2));
      // Parallax: the date, title, role and points of each role slide at different speeds; the big year slides slowest
      const r = (n.li.offsetLeft + n.li.offsetWidth / 2 - hxShift - hxVW / 2) / hxVW;
      const kids = roleKids[i];
      const amp = hxLane < 64 ? 0.6 : 1;
      kids.forEach((k, j) => { const f = kids.length > 1 ? j / (kids.length - 1) - 0.5 : 0; k.style.translate = (-r * f * 44 * amp).toFixed(1) + 'px 0'; });
      const yr = n.li.lastElementChild;
      if (yr && yr.classList.contains('exp-year')) yr.style.translate = (r * 140 * amp).toFixed(1) + 'px 0';
    });
    if (idx !== hxIdx) { hxIdx = idx; roles.forEach((li, i) => li.classList.toggle('on', i === idx)); }
  };
  pinQ.addEventListener('change', () => measure());

  /* ---------- Colour wash: the background gradients travel as the page scrolls ---------- */
  const aura = $$('.aura i');

  /* ---------- Depth: the parts of each layer and each role spread apart away from the middle of the screen
     and come together as it reaches the middle. Layers also glide in from the side. Wide screens only. ---------- */
  const depth = $$(RIDES ? '#stages > li, #timeline > li' : '#stages > li').map((el) => ({ el, kids: [...el.children], slide: !!el.closest('#stages'), top: 0, h: 0, set: false }));

  const measure = () => {
    measurePin();
    measureHx();
    par.forEach((p) => { p.top = docTop(p.el); p.h = p.el.offsetHeight; });
    bands.forEach((b) => { b.top = docTop(b.el); b.h = b.el.offsetHeight; b.w = b.el.scrollWidth; });
    heroH = hero ? hero.offsetHeight : 1;
    docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (portrait) { portraitTop = docTop(portrait); portraitH = portrait.offsetHeight; }
    depth.forEach((d) => { d.top = docTop(d.el); d.h = d.el.offsetHeight; });
    docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  };
  measure();
  window.addEventListener('load', measure);
  window.addEventListener('resize', measure, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  if ('ResizeObserver' in window) { let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(measure, 120); }).observe(document.body); }

  let vel = 0, skew = 0;
  const applyScroll = (y) => {
    const vh = window.innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + clamp(y / docH, 0, 1).toFixed(4) + ')';
    if (still()) return;
    // Layered parallax: each element drifts relative to the centre of the screen
    for (const p of par) {
      // Nothing drifts inside the held-still work section
      if (pinOn && pin.contains(p.el)) { if (p.el.style.translate) p.el.style.translate = ''; continue; }
      const mid = p.top + p.h / 2 - (y + vh / 2);
      if (Math.abs(mid) > vh * 1.6 + p.h) continue;
      // Stacked hero columns on a phone: the text only ever drifts up and the chat only ever drifts down,
      // so they pull apart and never cover each other
      if (p.wideOnly && !wideQ.matches) {
        const m = p.speed < 0 ? Math.min(0, mid) : Math.max(0, mid);
        p.el.style.translate = '0 ' + (m * Math.abs(p.speed) * 1.5).toFixed(1) + 'px';
        continue;
      }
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
      if (hxOn && !d.slide) continue;
      const wide = wideQ.matches;
      const mid = d.top + d.h / 2 - (y + vh / 2);
      if (Math.abs(mid) > vh * 1.3 + d.h) continue;
      const r = clamp(mid / vh, -1, 1);
      const n = d.kids.length;
      const amp = wide ? 24 : 12;
      d.kids.forEach((k, i) => {
        const f = n > 1 ? i / (n - 1) - 0.5 : 0;
        k.style.translate = '0 ' + (r * f * amp).toFixed(1) + 'px';
      });
      // Wide screens: layers glide in from the side. Phones: they fade up from a little lower instead
      if (d.slide) {
        if (wide) { d.el.style.translate = (r * r * 24).toFixed(1) + 'px 0'; d.el.style.opacity = ''; }
        else { d.el.style.translate = ''; d.el.style.opacity = ''; }
      }
      d.set = true;
    }
    // The name stays whole and readable: no letter peel (the hero block drifts as one piece instead)
    // Big type bands slide sideways as they cross the screen
    for (const b of bands) {
      const prog = clamp((y + vh - b.top) / (vh + b.h), -0.1, 1.1);
      const travel = Math.max(0, (b.w || 0) - window.innerWidth) * 0.5 + window.innerWidth * 0.25;
      const x = b.dir > 0 ? -prog * travel : -travel + prog * travel;
      b.el.style.translate = x.toFixed(1) + 'px 0';
    }
    // Portrait settles in with a slight zoom (no wipe, so the face is visible from the start)
    if (portrait) {
      const pp = clamp((y + vh - portraitTop) / (vh * 0.6), 0, 1);
      portrait.style.scale = (1.05 - pp * 0.05).toFixed(3);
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
    hxFrame(y);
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
