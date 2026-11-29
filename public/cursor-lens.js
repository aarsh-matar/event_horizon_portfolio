(() => {
  const canHover = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const radius = 86;
  const strength = 92;
  const measurePreview = new URLSearchParams(location.search).get('measure') === '1';
  const targets = [...document.querySelectorAll([
    '.mast a', '.title h1', '.subtitle-visual', '.threshold > *',
    'main h2', 'main h3', 'main p', '.cases .placement',
    '.member-count', '.experience li', '#visits',
    ...(measurePreview ? ['.contact a'] : [])
  ].join(','))];
  const active = new Map();

  function svgElement(name, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  const filters = svgElement('svg', { width: 0, height: 0, 'aria-hidden': 'true' });
  filters.classList.add('cursor-filters');
  const defs = svgElement('defs', {});
  filters.append(defs);
  document.body.append(filters);
  const handles = targets.map((target, index) => {
    const id = 'cursor-field-' + index;
    const contactLink = target.matches('.contact a');
    const filter = svgElement('filter', {
      id, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB'
    });
    const neutral = svgElement('feFlood', { 'flood-color': '#808080', result: 'neutral' });
    // The displacement texture includes the same magnifying ring as the backdrop shader.
    const lens = svgElement('feImage', {
      href: '/lens-map.png', width: radius * 2, height: radius * 2,
      preserveAspectRatio: 'none', result: 'lens'
    });
    filter.append(neutral, lens,
      svgElement('feComposite', { in: 'lens', in2: 'neutral', operator: 'over', result: 'field' }),
      svgElement('feDisplacementMap', {
        in: 'SourceGraphic', in2: 'field', scale: contactLink ? 30 : strength,
        xChannelSelector: 'R', yChannelSelector: 'G'
      })
    );
    defs.append(filter);
    return { target, id, filter, lens, contactLink };
  });

  let point = null;
  let frame = 0;

  function draw() {
    frame = 0;
    document.dispatchEvent(new CustomEvent('cursor-lens', { detail: point }));
    // Read positions first so filter updates do not force a layout for every target.
    const close = point ? handles.flatMap(handle => {
      const rect = handle.target.getBoundingClientRect();
      const dx = Math.max(rect.left - point.x, 0, point.x - rect.right);
      const dy = Math.max(rect.top - point.y, 0, point.y - rect.bottom);
      const inRange = handle.contactLink ? dx === 0 && dy === 0 : Math.hypot(dx, dy) < radius;
      return rect.width && rect.height && inRange ? [{ handle, rect }] : [];
    }) : [];
    const affected = new Set(close.map(({ handle }) => handle.target));
    for (const [target, previousFilter] of active) {
      if (affected.has(target)) continue;
      target.style.filter = previousFilter;
      active.delete(target);
    }

    for (const { handle: { target, id, filter, lens }, rect } of close) {
      filter.setAttribute('x', -radius);
      filter.setAttribute('y', -radius);
      filter.setAttribute('width', rect.width + radius * 2);
      filter.setAttribute('height', rect.height + radius * 2);
      lens.setAttribute('x', point.x - rect.left - radius);
      lens.setAttribute('y', point.y - rect.top - radius);
      if (!active.has(target)) {
        active.set(target, target.style.filter);
        target.style.filter = 'url(#' + id + ')';
      }
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function clear() {
    if (!point) return;
    point = null;
    schedule();
  }

  addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || reduced.matches || !canHover.matches) {
      clear();
      return;
    }
    point = { x: event.clientX, y: event.clientY, radius };
    schedule();
  }, { passive: true });
  addEventListener('pointerout', event => { if (!event.relatedTarget) clear(); });
  addEventListener('blur', clear);
  addEventListener('scroll', () => { if (point) schedule(); }, { passive: true });
  addEventListener('resize', () => { if (point) schedule(); });
  reduced.addEventListener('change', clear);
  canHover.addEventListener('change', clear);
})();
