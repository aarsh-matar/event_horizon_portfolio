(() => {
  if (new URLSearchParams(location.search).get('measure') !== '1') return;

  const canHover = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const targets = 'a, button, h1, h2, h3, p, li, dt, dd, .placement, .member-count, .threshold > span, #visits';
  const overlay = document.createElement('div');
  const outline = document.createElement('div');
  const label = document.createElement('span');
  overlay.className = 'hover-measure';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.hidden = true;
  outline.className = 'hover-measure-frame';
  label.className = 'hover-measure-size';
  overlay.append(outline, label);
  document.body.append(overlay);

  let point = null;
  let frame = 0;

  function draw() {
    frame = 0;
    const target = point && document.elementFromPoint(point.x, point.y)?.closest(targets);
    if (!target || target.closest('[inert]')) {
      overlay.hidden = true;
      return;
    }

    // Measure the element's box while the lens displaces its painted contents.
    const { left, top, width, height } = target.getBoundingClientRect();
    const padding = 5;
    outline.style.transform = `translate(${left - padding}px,${top - padding}px)`;
    outline.style.width = `${width + padding * 2}px`;
    outline.style.height = `${height + padding * 2}px`;
    overlay.style.setProperty('--measure-center', `${left + width / 2}px`);
    overlay.style.setProperty('--measure-label-top', `${top >= 26 ? top - 25 : Math.max(4, top + 3)}px`);
    const dimensions = `${Math.round(width)} × ${Math.round(height)}`;
    if (label.textContent !== dimensions) label.textContent = dimensions;
    overlay.hidden = false;
  }

  function schedule() {
    if (point && !frame) frame = requestAnimationFrame(draw);
  }

  function clear() {
    point = null;
    overlay.hidden = true;
  }

  addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !canHover.matches) {
      clear();
      return;
    }
    point = { x: event.clientX, y: event.clientY };
    schedule();
  }, { passive: true });
  addEventListener('pointerout', event => { if (!event.relatedTarget) clear(); });
  addEventListener('blur', clear);
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  canHover.addEventListener('change', clear);
})();
