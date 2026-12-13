{
  // Trace panel: step through the rows. Without JS or with reduced motion, all rows stay static.
  const rows = [...document.querySelectorAll('#rows li')];
  const status = document.getElementById('status');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let i = 0;
  let timer = null;

  const show = (n) => {
    rows.forEach((r, k) => {
      r.classList.toggle('on', k === n);
      r.classList.toggle('done', k < n);
    });
    status.textContent = rows[n].dataset.s;
  };

  const tick = () => {
    show(i);
    const last = i === rows.length - 1;
    i = last ? 0 : i + 1;
    timer = setTimeout(tick, last ? 2600 : 1100);
  };

  const start = () => {
    clearTimeout(timer);
    if (still.matches || !rows.length) {
      rows.forEach((r) => r.classList.remove('on', 'done'));
      if (status) status.textContent = 'Verified';
      return;
    }
    i = 0;
    tick();
  };

  if (rows.length && status) {
    start();
    still.addEventListener('change', start);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearTimeout(timer); else if (!still.matches) tick();
    });
  }

  // Copy email
  const copy = document.getElementById('copy');
  if (copy) {
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText('siddiquitaha72@gmail.com');
        copy.textContent = 'Copied';
      } catch (e) {
        copy.textContent = 'Press ⌘C';
      }
      setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
    });
  }
}
