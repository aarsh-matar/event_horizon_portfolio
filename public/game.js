const flightDuration = 15;

export function createFlight(canvas, drawScene, restoreApproach) {
  const ctx = canvas.getContext('2d');
  const ready = document.querySelector('.flight');
  const telemetry = document.querySelector('.telemetry');
  const launch = document.querySelector('#launch');
  const retry = document.querySelector('#retry');
  const results = document.querySelector('#game-result');
  const resultText = document.querySelector('#result');
  const scoreOutput = document.querySelector('#score');
  const timeOutput = document.querySelector('#time');
  const bestOutput = document.querySelector('#best');
  const aim = { x: .5, y: .44 };
  const keys = new Set();
  const destroyed = new Set();
  let active = false;
  let running = false;
  let frame, start, last, lastFire, score, scene;
  let sparks = [];

  function aimAt(event) {
    const bounds = canvas.getBoundingClientRect();
    aim.x = (event.clientX - bounds.left) / bounds.width;
    aim.y = (event.clientY - bounds.top) / bounds.height;
  }

  function fire(now = performance.now()) {
    if (!running || now - lastFire < 180) return;
    lastFire = now;
    sparks.push({ ...aim, until: now + 95 });
    const { width, height, targets } = scene;
    const leftEdge = .058 + aim.y * .105;
    if (aim.y > .82 || aim.x < leftEdge || aim.x > 1 - leftEdge) return;
    const target = targets.findLastIndex(rock => rock.opacity > .18 && !destroyed.has(rock.id)
      && Math.hypot(rock.x - aim.x * width, rock.y - aim.y * height) <= rock.radius + 7);
    if (target < 0) return;
    destroyed.add(targets[target].id);
    scoreOutput.value = ++score;
  }

  function loop(now) {
    const delta = Math.min(.035, Math.max(0, (now - last) / 1000));
    const elapsed = Math.max(0, (now - start) / 1000);
    last = now;
    timeOutput.value = Math.max(0, Math.ceil(flightDuration - elapsed));
    if (elapsed >= flightDuration) {
      finish();
      return;
    }

    aim.x = Math.min(.89, Math.max(.11, aim.x + delta * .64 * (Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')))));
    aim.y = Math.min(.82, Math.max(0, aim.y + delta * .64 * (Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp')))));
    if (keys.has('Space')) fire(now);

    scene = drawScene(1, elapsed, destroyed);
    const { width, height } = scene;
    sparks = sparks.filter(spark => spark.until > now);
    for (const spark of sparks) {
      ctx.strokeStyle = '#ffcf91';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width / 2, height * .85);
      ctx.lineTo(spark.x * width, spark.y * height);
      ctx.stroke();
    }

    const x = aim.x * width;
    const y = aim.y * height;
    ctx.strokeStyle = '#ffe0b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.moveTo(x - 16, y);
    ctx.lineTo(x + 16, y);
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x, y + 16);
    ctx.stroke();
    frame = requestAnimationFrame(loop);
  }

  function finish() {
    running = false;
    delete canvas.parentElement.dataset.playing;
    const best = Math.max(score, Number(bestOutput.value));
    bestOutput.value = best;
    try { localStorage.setItem('aarsh-flight-best', String(best)); } catch {}
    resultText.textContent = 'Flight complete · ' + score + ' ' + (score === 1 ? 'asteroid' : 'asteroids') + ' cleared';
    results.hidden = false;
    const bounds = canvas.getBoundingClientRect();
    if (bounds.bottom > 0 && bounds.top < innerHeight) retry.focus({ preventScroll: true });
  }

  function startFlight() {
    cancelAnimationFrame(frame);
    active = running = true;
    canvas.parentElement.dataset.playing = '';
    ready.hidden = results.hidden = true;
    telemetry.hidden = false;
    destroyed.clear();
    keys.clear();
    sparks = [];
    aim.x = .5;
    aim.y = .44;
    score = 0;
    scoreOutput.value = 0;
    timeOutput.value = flightDuration;
    try { bestOutput.value = Number(localStorage.getItem('aarsh-flight-best')) || 0; } catch {}
    scene = drawScene(1);
    start = last = performance.now();
    lastFire = -Infinity;
    canvas.focus({ preventScroll: true });
    frame = requestAnimationFrame(loop);
  }

  function exitFlight() {
    if (!active) return;
    running = active = false;
    delete canvas.parentElement.dataset.playing;
    cancelAnimationFrame(frame);
    keys.clear();
    telemetry.hidden = results.hidden = true;
    restoreApproach();
    requestAnimationFrame(() => { if (!ready.hidden) launch.focus({ preventScroll: true }); });
  }

  launch.addEventListener('click', startFlight);
  retry.addEventListener('click', startFlight);
  document.querySelector('#exit').addEventListener('click', exitFlight);
  canvas.addEventListener('pointermove', aimAt);
  canvas.addEventListener('pointerdown', event => {
    if (!running || event.button !== 0) return;
    aimAt(event);
    fire();
  });
  canvas.parentElement.addEventListener('keydown', event => {
    if (event.code === 'Escape') exitFlight();
  });
  canvas.addEventListener('keydown', event => {
    if (running && (event.code === 'Space' || event.code.startsWith('Arrow'))) {
      event.preventDefault();
      keys.add(event.code);
    }
  });
  canvas.addEventListener('keyup', event => keys.delete(event.code));
  canvas.addEventListener('blur', () => keys.clear());
  return { get active() { return active; } };
}
