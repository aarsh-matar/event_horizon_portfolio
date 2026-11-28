import { drawCockpit, drawRock } from './flight-visuals.js';
import { createFlight } from './game.js';

const canvas = document.querySelector('#game');
const approach = canvas.closest('.cockpit');
const viewport = canvas.parentElement;
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

const random = randomSequence(145);
const stars = Array.from({ length: 240 }, () => [random(), random(), random()]);
const rocks = Array.from({ length: 32 }, (_, index) => {
  const angle = index * 2.39996;
  const distance = .35 + random() * 3.25;
  return {
    id: index,
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    z: 2 + random() * 16,
    size: .10 + random() ** 2 * .36,
    rotation: random() * Math.PI * 2,
    spin: (random() - .5) * 3.6,
    edges: Array.from({ length: 9 }, () => .72 + random() * .37)
  };
}).sort((a, b) => b.z - a.z);

function smooth(lower, upper, value) {
  const step = Math.min(1, Math.max(0, (value - lower) / (upper - lower)));
  return step * step * (3 - 2 * step);
}

function drawScene(progress, flightSeconds = 0, destroyed = null) {
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  const ratio = Math.min(devicePixelRatio, 1.5, 1600 / width, 1150 / height);
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.globalAlpha = 1;

  const seat = smooth(.58, .96, progress);
  const approachDepth = progress * 11.8 + flightSeconds * 1.22;
  const focusX = width * (.49 + .035 * Math.sin(progress * Math.PI));
  const focusY = height * (.46 + .03 * seat);
  const glow = ctx.createRadialGradient(focusX, focusY, 0, focusX, focusY, Math.max(width, height) * .65);
  glow.addColorStop(0, '#2a1d26');
  glow.addColorStop(.56, '#13121b');
  glow.addColorStop(1, '#08090c');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const streak = (1 - seat) * smooth(.05, .55, progress);
  for (const [x, y, brightness] of stars) {
    const px = x * width;
    const py = y * height;
    ctx.fillStyle = brightness > .9 ? '#e5cebb' : '#807789';
    ctx.globalAlpha = .24 + brightness * .55;
    ctx.fillRect(px, py, brightness > .9 ? 2 : 1, 1);
    if (streak > 0 && brightness > .87) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + (px - focusX) * streak * .082, py + (py - focusY) * streak * .082);
      ctx.strokeStyle = '#b1a5b5';
      ctx.stroke();
    }
  }

  const focal = Math.min(width, height) * .84;
  const projected = [];
  for (const rock of rocks) {
    const distance = rock.z - approachDepth;
    const cycle = destroyed ? Math.max(0, Math.ceil((.16 - distance) / 17.5)) : 0;
    const id = rock.id + ':' + cycle;
    if (destroyed?.has(id)) continue;
    const z = distance + cycle * 17.5;
    if (z <= .15) continue;
    const scale = focal / z;
    const x = focusX + (rock.x - progress * .20) * scale;
    const y = focusY + (rock.y + progress * .15) * scale;
    const radius = rock.size * scale;
    if (x + radius < 0 || x - radius > width || y + radius < 0 || y - radius > height) continue;
    const returnFade = cycle ? smooth(.8, 5, flightSeconds) * (1 - smooth(12, 17.5, z)) : 1;
    const opacity = smooth(.15, .55, z) * (1 - smooth(9, 22, z) * .52) * returnFade;
    if (opacity < .02) continue;
    projected.push({
      id, z, x, y, radius, opacity, edges: rock.edges,
      rotation: rock.rotation + (progress + flightSeconds * .16) * rock.spin
    });
  }
  projected.sort((a, b) => b.z - a.z);
  for (const rock of projected) {
    ctx.globalAlpha = rock.opacity;
    drawRock(ctx, rock);
  }

  if (seat > 0) {
    ctx.save();
    ctx.globalAlpha = smooth(.58, .76, progress);
    ctx.translate(0, height * (1 - seat) * .25);
    ctx.translate(width / 2, height);
    const entryScale = 1 + (1 - seat) * .42;
    ctx.scale(entryScale, entryScale);
    ctx.translate(-width / 2, -height);
    drawCockpit(ctx, width, height);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  return { width, height, targets: projected };
}

const ready = document.querySelector('.flight');
const flight = ctx && createFlight(canvas, drawScene, schedule);
let frame = 0;

function render() {
  frame = 0;
  if (flight.active) return;
  const bounds = approach.getBoundingClientRect();
  const height = viewport.clientHeight;
  if (bounds.bottom <= 0 || bounds.top >= innerHeight || !height) return;
  const travel = Math.max(1, bounds.height - height);
  const arrived = reduced.matches || -bounds.top >= travel - 1;
  const progress = arrived ? 1 : Math.min(1, Math.max(0, -bounds.top / travel));
  drawScene(progress);
  ready.hidden = !arrived;
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(render);
}

if (flight) {
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
  schedule();
} else {
  ready.hidden = false;
  document.querySelector('#launch').disabled = true;
  document.querySelector('#flight-error').textContent = 'This browser couldn’t open the asteroid field.';
}
