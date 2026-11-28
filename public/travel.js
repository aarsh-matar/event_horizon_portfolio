(() => {
  const travel = document.querySelector('#travel');
  const canvas = document.querySelector('#hyperspace');
  const ctx = canvas.getContext('2d');
  const earth = travel.querySelector('.earth');
  const skip = travel.querySelector('.travel-skip');
  const surface = document.querySelector('#top');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!ctx) return;

  const stars = Array.from({ length: 290 }, () => ({
    angle: Math.random() * Math.PI * 2,
    spread: .17 + Math.random() * 2.1,
    depth: Math.random(),
    light: .28 + Math.random() * .67
  }));
  const ease = (from, to, progress) => {
    const t = Math.min(1, Math.max(0, (progress - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  let active;
  let frame = 0;
  let started;
  let returned = false;
  let lastScroll = scrollY;

  function arrive() {
    if (returned) return;
    returned = true;
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    window.scrollTo({ top: 0, behavior: 'instant' });
    surface.focus({ preventScroll: true });
    lastScroll = scrollY;
  }

  function finish() {
    if (active === 'return') arrive();
    if (document.activeElement === skip) surface.focus({ preventScroll: true });
    cancelAnimationFrame(frame);
    active = null;
    travel.hidden = true;
    document.documentElement.classList.remove('launching', 'travel-reveal');
    document.dispatchEvent(new Event('travelchange'));
  }

  function draw(progress) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 1.4, 1550 / width);
    const pixelsWide = Math.round(width * ratio);
    const pixelsHigh = Math.round(height * ratio);
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const looping = active === 'return';
    const speed = looping
      ? ease(0, .34, progress) * (1 - ease(.57, 1, progress))
      : ease(.20, .43, progress) * (1 - ease(.63, .91, progress));
    const distance = (looping ? 2.6 : 4.3) * ease(looping ? 0 : .18, .90, progress);
    const x0 = width * (.50 + .045 * speed);
    const y0 = height * .49;
    const radius = Math.max(width, height);
    const glow = ctx.createRadialGradient(x0, y0, 0, x0, y0, radius * .68);
    glow.addColorStop(0, looping ? '#331a27' : '#14294b');
    glow.addColorStop(.35, '#0c1020');
    glow.addColorStop(1, '#04050b');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width, height) * 1.9;
    for (const star of stars) {
      const depth = ((star.depth - distance) % 1 + 1) % 1;
      const projection = scale * star.spread / (depth * 5 + .45);
      const dx = Math.cos(star.angle) * projection;
      const dy = Math.sin(star.angle) * projection;
      const x = x0 + dx;
      const y = y0 + dy;
      const tail = speed * (.27 + .61 * (1 - depth));
      const fade = ease(0, .10, depth) * (1 - ease(.92, 1, depth));
      ctx.globalAlpha = star.light * fade;
      ctx.fillStyle = star.light > .8 ? '#fff2de' : '#c6d4fb';
      const size = star.light > .8 ? 1.9 : 1;
      ctx.fillRect(x, y, size, size);
      if (tail > .015) {
        const endX = x - dx * tail;
        const endY = y - dy * tail;
        const beam = ctx.createLinearGradient(endX, endY, x, y);
        beam.addColorStop(0, '#456aff00');
        beam.addColorStop(.65, looping ? '#d581a8' : '#6689e4');
        beam.addColorStop(1, '#eef2ff');
        ctx.strokeStyle = beam;
        ctx.lineWidth = 1 + star.light * speed;
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    if (looping) {
      travel.style.opacity = ease(0, .23, progress) * (1 - ease(.62, 1, progress));
    } else {
      const departure = ease(.22, .46, progress);
      earth.style.transform = 'translate(-50%,-50%) translate('
        + departure * -27 + 'vw,' + departure * 14 + 'vh) rotate('
        + (progress * 9 - 7) + 'deg) scale(' + (1 + progress * .13 + departure * 1.55) + ')';
      earth.style.opacity = 1 - ease(.27, .46, progress);
      travel.style.opacity = 1 - ease(.73, 1, progress);
    }
  }

  function tick(now) {
    const duration = active === 'return' ? 870 : 3500;
    const progress = Math.min(1, (now - started) / duration);
    if (active === 'opening' && progress >= .66 && !document.documentElement.classList.contains('travel-reveal')) {
      document.documentElement.classList.add('travel-reveal');
      document.dispatchEvent(new Event('travelchange'));
    }
    draw(progress);
    if (active === 'return' && progress >= .53) arrive();
    if (progress < 1) frame = requestAnimationFrame(tick);
    else finish();
  }

  function play(kind) {
    active = kind;
    returned = false;
    travel.toggleAttribute('data-return', kind === 'return');
    travel.hidden = false;
    if (kind === 'opening') document.documentElement.classList.add('launching');
    started = performance.now();
    tick(started);
  }

  skip.addEventListener('click', finish);
  addEventListener('keydown', event => {
    if (event.key === 'Escape' && active) finish();
  });
  addEventListener('scroll', () => {
    const y = scrollY;
    if (active === 'opening' && y > 12) finish();
    const page = document.scrollingElement;
    const atEnd = page.scrollHeight - page.clientHeight - y <= 2;
    if (!active && !reduced.matches && y > lastScroll && atEnd) play('return');
    lastScroll = y;
  }, { passive: true });
  reduced.addEventListener('change', () => { if (reduced.matches && active) finish(); });

  if (!reduced.matches && scrollY < 2 && !location.hash) play('opening');
})();
