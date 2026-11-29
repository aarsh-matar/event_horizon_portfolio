const canvas = document.querySelector('#horizon');
const interestCanvas = document.querySelector('#interest-stream');
const interestContext = interestCanvas.getContext('2d');
const descent = document.querySelector('.descent');
const scene = document.querySelector('.scene');
const heroContents = [...scene.querySelectorAll(':scope > .wrap')];
const typedName = document.querySelector('#typed-name');
const fullName = typedName.textContent;
const nickname = 'MatarKulcha';
const subtitle = document.querySelector('.subtitle-visual');
const subtitleLines = [...subtitle.children].filter(element => element.tagName === 'SPAN');
const englishSubtitle = subtitleLines.map(line => line.textContent);
const subtitleScripts = [
  { language: 'zh-Hans', glyphs: ['立志成为博学家。', '在德里学习计算机科学。'] },
  { language: 'ja', glyphs: ['博学多才を目指して。', 'デリーで情報科学を専攻。'] },
  { language: 'en', glyphs: ['01000001 01010011 01010000', '01000011 01010011 01000100'] }
];
const scrambleDuration = 1500;
const scrambleFrames = 12;
const resolveFrames = 4;
const heroImage = document.createElement('canvas');
const painter = heroImage.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const gl = canvas.getContext('webgl', { alpha: false, antialias: false });

const lensWidth = 640;
const lensHeight = 512;
const criticalImpact = Math.sqrt(27) / 2;
const maxImpact = 17;
const maxAngle = Math.PI * 2;

// Sample Schwarzschild null geodesics in the plane of each ray. The table
// stores inverse radius against impact parameter and swept angle.
function radialAcceleration(u) {
  return (1.5 * u - 1) * u;
}

function buildLensTable() {
  const pixels = new Uint8Array(lensWidth * lensHeight * 4);
  const step = maxAngle / (lensHeight - 1);
  for (let column = 0; column < lensWidth; column++) {
    const x = 2 * column / (lensWidth - 1) - 1;
    const span = x < 0 ? criticalImpact : maxImpact - criticalImpact;
    const impact = Math.max(.03, criticalImpact + Math.sign(x) * x * x * span);
    let u = 0;
    let velocity = 1 / impact;
    pixels[column * 4 + 2] = 255;
    for (let row = 1; row < lensHeight; row++) {
      const a1 = radialAcceleration(u);
      const v2 = velocity + step * a1 / 2;
      const a2 = radialAcceleration(u + step * velocity / 2);
      const v3 = velocity + step * a2 / 2;
      const a3 = radialAcceleration(u + step * v2 / 2);
      const v4 = velocity + step * a3;
      const a4 = radialAcceleration(u + step * v3);
      u += step * (velocity + 2 * v2 + 2 * v3 + v4) / 6;
      velocity += step * (a1 + 2 * a2 + 2 * a3 + a4) / 6;
      if (u <= 0 || u >= 1) break;
      const value = Math.round(u * 65535);
      const index = (row * lensWidth + column) * 4;
      pixels[index] = value >> 8;
      pixels[index + 1] = value & 255;
      pixels[index + 2] = 255;
    }
  }
  return pixels;
}

function initialize() {
  if (!gl) return null;
  const vertices = 'attribute vec2 position; void main(){gl_Position=vec4(position,0.,1.);}';
  const fragment = `
    precision highp float;
    uniform vec2 size;
    uniform vec2 home;
    uniform float progress;
    uniform float depth;
    uniform float orbitTime;
    uniform float overlay;
    uniform vec3 cursorLens;
    uniform sampler2D hero;
    uniform sampler2D lens;
    const float PI = 3.14159265;
    const float criticalImpact = 2.59807621;
    const float horizon = .173;
    const vec2 heading = vec2(-.94,.342);

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*(3.-2.*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                 mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
    }
    float dust(vec2 p) {
      return .57*noise(p) + .25*noise(p*2.03+2.) + .12*noise(p*4.11) + .06*noise(p*8.17);
    }
    mat2 rotation(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

    vec3 sky(vec2 p, vec2 tangent, float lensStretch, vec2 tracking, bool brighter) {
      float nebula = dust((p+tracking*.48)*3.4+12.);
      vec3 color = vec3(.013,.014,.022) + pow(nebula,3.)*vec3(.11,.093,.103);
      for (int i=0;i<3;i++) {
        float layer = float(i);
        vec2 q = (p+tracking*(.73+layer*.16))*(29.+layer*43.)+layer*8.2;
        vec2 cell = floor(q);
        float seed = hash(cell+layer*4.);
        vec2 offset = .18+.64*vec2(hash(cell+7.),hash(cell+31.));
        vec2 spot = fract(q)-offset;
        spot -= tangent * dot(spot,tangent) * lensStretch;
        float point = exp(-length(spot)*(15.+layer*5.));
        float twinkle = .83+.17*sin(orbitTime*(.63+seed)+hash(cell+11.)*6.283);
        float threshold = brighter ? .924+layer*.007 : .948;
        float light = brighter ? .62+seed*.80 : .48+seed*.65;
        color += mix(vec3(.66,.79,1.),vec3(1.,.83,.62),hash(cell+8.))
               * point * step(threshold,seed) * light * twinkle;
      }
      return color;
    }

    vec3 diskColor(float radius, float azimuth, float light, float timeDelay) {
      // Inner material orbits faster. Periodic coordinates keep the flow seamless.
      float speed = .31 + .52*exp(-radius*3.5);
      float orbit = azimuth + (orbitTime-timeDelay)*speed;
      vec2 flow = vec2(cos(orbit),sin(orbit));
      float folds = dust(flow*3.2 + vec2(radius*16.,radius*11.));
      float wisps = dust(flow*6.4 + vec2(radius*69.+folds*2.8,radius*31.));
      float stripes = .5+.5*cos(radius*143.+folds*2.7+wisps*.8);
      float heat = light*(.32+.79*folds+.36*wisps)*(.82+.18*stripes);
      return vec3(1.45,.46,.065)*heat
           + vec3(1.42,1.08,.52)*pow(heat,2.2)
           + vec3(1.1,1.03,.78)*pow(heat,3.3);
    }

    float inverseRadius(float impact, float sweep) {
      float offset = impact-criticalImpact;
      float span = offset < 0. ? criticalImpact : 17.-criticalImpact;
      float column = .5+.5*sign(offset)*sqrt(abs(offset)/span);
      vec2 uv = (vec2(column,sweep/(2.*PI))*vec2(639.,511.)+.5)/vec2(640.,512.);
      vec3 sampleValue = texture2D(lens,uv).rgb;
      return sampleValue.b > .999 ? dot(sampleValue.rg,vec2(65280.,255.))/65535. : 0.;
    }

    vec3 diskIntersection(float impact, vec2 direction, float sweep, float imageOrder) {
      float u = inverseRadius(impact,sweep);
      float radius = 1./max(u,.0001);
      float extent = smoothstep(2.95,3.8,radius)*(1.-smoothstep(9.,13.3,radius));
      if (extent <= 0.) return vec3(0.);
      float orbit = atan(cos(sweep)*.989-sin(sweep)*direction.y*.147,
                          sin(sweep)*direction.x);
      float beaming = mix(.36,1.45,1.-smoothstep(-.68,.85,direction.x));
      float heat = extent*beaming*(.60+.37*exp(-(radius-4.)*.20))
                   * mix(1.19,.53,imageOrder);
      return diskColor(radius*.062,orbit,heat,imageOrder*1.45);
    }

    vec3 exterior(vec2 plane, vec2 center, float zoom, vec2 tracking) {
      vec2 p = (plane-center)/zoom;
      vec2 q = rotation(-.24)*p;
      float r = length(q);
      vec2 direction = q/max(r,.0001);
      float impact = r*(criticalImpact/horizon);
      float lensEdge = exp(-abs(r-horizon)*13.);
      vec2 tangent = vec2(-p.y,p.x)/max(r,.0001);
      vec2 bend = p*(1.+.065/(dot(p,p)+.031));
      bend = rotation(lensEdge*.25)*bend;
      float shadow = smoothstep(horizon-.002,horizon+.002,r);
      vec3 space = sky(bend+center/zoom+vec2(.38,-.21),tangent,.76*lensEdge,tracking,true)*1.08;
      float scatter = exp(-abs(q.x+.24)*2.1-abs(q.y)*4.);
      space += vec3(.077,.039,.019)*scatter;
      vec3 color = mix(vec3(.006,.004,.004),space,shadow);
      if (impact < 17.) {
        // The first intersection covers both the foreground and the upper arc.
        // A ray that bends farther can expose the secondary image below.
        float sweep = atan(.147,-direction.y*.989);
        color += diskIntersection(impact,direction,sweep,0.);
        color += diskIntersection(impact,direction,sweep+PI,1.);
      }
      float a = atan(q.y,q.x+.000001);
      float thin = exp(-abs(r-horizon-.001)*370.);
      float shimmer = .65+.35*noise(vec2(cos(a-orbitTime*.53),sin(a-orbitTime*.53))*33.);
      color += vec3(.78,.37,.114)*thin*shimmer*.45;
      color += vec3(.13,.049,.013)*exp(-abs(q.x+.21)*4.8-abs(q.y)*11.);
      return color;
    }

    vec3 passage(vec2 p, float force) {
      float r = length(p);
      float a = atan(p.y,p.x+.000001);
      vec2 direction = p/max(r,.0001);
      float angle = a + .14*log(1.+r*8.) + depth*.48;
      vec2 coil = vec2(cos(angle),sin(angle));
      float bands = dust(coil*9.3+vec2(r*.39,depth*.9));
      float filament = pow(dust(coil*54.0+depth*.24),5.);
      float wall = smoothstep(.06,.68,r);
      vec3 color = vec3(.015,.012,.021);
      color += vec3(.21,.119,.151) * bands * wall;
      color += vec3(.97,.48,.22) * filament * wall * (.45+force*1.1);
      color += vec3(.045,.022,.014)*wall*pow(.5+.5*sin(a*7.+depth),3.);
      // Radial samples share an angle and span a long range along each ray.
      for (int i=0;i<6;i++) {
        float f = float(i)/5.;
        float separation = force*(.02+.35*f*f);
        vec2 stretched = (p-direction*separation*r) * (1.1-.25*force);
        color += max(sky(stretched+vec2(depth*.34,-.41),vec2(0.),0.,vec2(0.),false)-.033,vec3(0.))
               * (.12+.08*force);
      }
      return color;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy/size;
      float aspect = size.x/size.y;
      vec2 proportions = vec2(aspect,1.);
      vec2 plane = (uv-.5)*proportions;
      float rimSheen = 0.;
      if (cursorLens.z > 0.) {
        vec2 focus = (cursorLens.xy-.5)*proportions;
        vec2 offset = plane-focus;
        float radius = length(offset)/cursorLens.z;
        float falloff = max(0.,1.-radius*radius);
        falloff *= falloff;
        float rim = smoothstep(.13,.19,radius)*(1.-smoothstep(.25,.38,radius));
        vec2 bent = rotation(.78*falloff)*offset*(1.+1.16*falloff);
        // Sampling closer to the pointer enlarges the scene inside this band.
        vec2 enlarged = rotation(.12)*offset*.70;
        plane = focus + mix(bent,enlarged,rim);
        float edge = (radius-.275)*44.;
        rimSheen = exp(-edge*edge)*(.45+.55*max(0.,offset.y/max(length(offset),.0001)));
      }
      float wide = smoothstep(.72,1.2,aspect);
      vec2 entrance = (home-.5)*proportions;
      float plunge = smoothstep(.13,.88,progress);
      vec2 tracking = heading*(orbitTime*.047);
      vec2 center = mix(entrance,vec2(0.),smoothstep(0.,.55,progress));
      float initialZoom = mix(.78,1.26,wide);
      float push = initialZoom + 4.4*pow(plunge,2.4);
      float edge = max(abs(uv.x-.5),abs(uv.y-.5))*2.;
      float warp = smoothstep(.21,.83,progress);
      float radial = length(plane);
      vec2 twisted = rotation(warp*(.15+.47*edge)) * plane;
      vec2 opticallyWarped = twisted/(1.+warp*(1.7*edge*edge+.65*radial));
      float dive = smoothstep(.45,.83,progress);
      vec3 color = vec3(0.);
      if (dive < 1.) color += exterior(opticallyWarped,center,push,tracking)*(1.-dive);
      if (dive > 0.) color += passage(plane,1.-smoothstep(.83,1.,progress))*dive;
      color += vec3(.22,.072,.024)*edge*edge*warp*(1.-dive);
      color = 1.-exp(-color*1.47);
      color = pow(color,vec3(.91));
      if (overlay > 0.) {
        // Inverse polar warp of the opening typography and controls.
        float pull = smoothstep(.025,.65,progress);
        vec2 toward = plane-center;
        float distance = length(toward);
        float angle = pull*(.14+.66*exp(-distance*3.));
        float sourceRadius = pow(distance+.00001,1.-.43*pull)*exp(1.14*pull);
        vec2 source = mix(center,entrance,pull*.72)
                    + rotation(-angle)*(toward/max(distance,.00001))*sourceRadius;
        vec2 sampleUV = source/vec2(aspect,1.)+.5;
        if (all(greaterThanEqual(sampleUV,vec2(0.))) && all(lessThanEqual(sampleUV,vec2(1.)))) {
          vec4 ink = texture2D(hero,vec2(sampleUV.x,1.-sampleUV.y));
          float fade = overlay*(1.-smoothstep(.49,.75,progress));
          color = mix(color,ink.rgb,ink.a*fade);
        }
      }
      color += rimSheen*vec3(.040,.038,.033);
      gl_FragColor = vec4(color,1.);
    }`;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertices], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lensWidth, lensHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, buildLensTable());
  gl.uniform1i(gl.getUniformLocation(program, 'lens'), 1);
  gl.activeTexture(gl.TEXTURE0);
  const names = ['size', 'home', 'progress', 'depth', 'orbitTime', 'overlay', 'cursorLens'];
  return Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, name)]));
}

// Paint the live hero layout once per viewport size. Native elements stay in
// the document and regain their visual representation when scrolling back.
function paintHero(ratio) {
  if (!painter) return false;
  heroImage.width = canvas.width;
  heroImage.height = canvas.height;
  const origin = scene.getBoundingClientRect();
  painter.setTransform(ratio, 0, 0, ratio, 0, 0);
  const range = document.createRange();
  for (const group of heroContents) {
    for (const element of [group, ...group.querySelectorAll('a, .name-visual .name-caret')]) {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const x = rect.left - origin.left;
      const y = rect.top - origin.top;
      painter.fillStyle = style.backgroundColor;
      painter.fillRect(x, y, rect.width, rect.height);
      if (parseFloat(style.borderBottomWidth)) {
        painter.fillStyle = style.borderBottomColor;
        painter.fillRect(x, y + rect.height - parseFloat(style.borderBottomWidth), rect.width, parseFloat(style.borderBottomWidth));
      }
      if (parseFloat(style.borderLeftWidth)) {
        painter.strokeStyle = style.borderLeftColor;
        painter.lineWidth = parseFloat(style.borderLeftWidth);
        painter.strokeRect(x, y, rect.width, rect.height);
      }
    }

    const walker = document.createTreeWalker(group, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const style = getComputedStyle(node.parentElement);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
      painter.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      painter.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
      painter.fillStyle = style.color;
      const metrics = painter.measureText('Hg');
      const ascent = metrics.fontBoundingBoxAscent ?? parseFloat(style.fontSize)*.8;
      const descent = metrics.fontBoundingBoxDescent ?? parseFloat(style.fontSize)*.2;
      for (const word of node.data.matchAll(/\S+/g)) {
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const rect = range.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        const x = rect.left - origin.left;
        const baseline = rect.top - origin.top + (rect.height + ascent - descent)/2;
        painter.fillText(word[0], x, baseline);
        if (style.textDecorationLine.includes('underline')) {
          const offset = parseFloat(style.fontSize)*.22;
          painter.fillRect(x, baseline + offset, rect.width, 1);
        }
      }
    }
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, heroImage);
  return true;
}

let shader = initialize();
if (!shader) canvas.hidden = true;
let heroReady = false;
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  canvas.hidden = true;
  heroReady = false;
  schedule();
});
canvas.addEventListener('webglcontextrestored', () => {
  shader = initialize();
  canvas.hidden = !shader;
  schedule();
});

const typingPhases = [
  { text: fullName, hold: 2300, erase: true, step: 58 },
  { text: nickname, hold: 1550, erase: false, step: 110 },
  { text: nickname, hold: 0, erase: true, step: 68 },
  { text: fullName, hold: 0, erase: false, step: 98 }
];
const typingDuration = typingPhases.reduce((sum, phase) => sum + phase.hold + phase.text.length * phase.step, 0);

function nameAt(elapsed) {
  let time = elapsed % typingDuration;
  for (const { text, hold, erase, step } of typingPhases) {
    const span = hold + text.length * step;
    if (time >= span) {
      time -= span;
      continue;
    }
    const changes = Math.floor(Math.max(0, time - (erase ? hold : 0)) / step);
    return text.slice(0, erase ? text.length - changes : changes);
  }
  return fullName;
}

let frame = 0;
let lastDraw = -Infinity;
let orbitTime = 0;
let nameTime = 0;
let lastNameTick = null;
let pointerLens = null;
let subtitleFrame = scrambleFrames + resolveFrames;

function pickGlyph(glyphs) {
  return glyphs[Math.floor(Math.random() * glyphs.length)];
}

function updateSubtitle(elapsed) {
  const end = scrambleFrames + resolveFrames;
  const index = Math.min(end, Math.floor(elapsed / scrambleDuration * end));
  if (index === subtitleFrame) return;
  subtitleFrame = index;

  const script = index < scrambleFrames ? subtitleScripts[index % subtitleScripts.length] : null;
  subtitle.lang = script?.language ?? 'en';
  subtitle.classList.toggle('subtitle-binary', script === subtitleScripts[2]);
  subtitleLines.forEach((element, line) => {
    if (script) {
      const glyphs = script.glyphs[line];
      const pool = glyphs.replace(/[\s。]/g, '');
      element.textContent = glyphs.replace(/[^\s。]/g, () => pickGlyph(pool));
      return;
    }
    const text = englishSubtitle[line];
    const resolved = Math.ceil(text.length * (index - scrambleFrames) / resolveFrames);
    element.textContent = text.slice(0, resolved)
      + text.slice(resolved).replace(/[^\s.]/g, () => pickGlyph('01#*'));
  });
  heroReady = false;
}

const returnDuration = 1150;
let returnTrip = null;

function smoothstep(from, to, progress) {
  const t = Math.max(0, Math.min(1, (progress-from)/(to-from)));
  return t*t*(3-2*t);
}

function openingCenter(width, height) {
  const wide = smoothstep(.72, 1.2, width/height);
  return {
    x: width*(.5 + .245*wide) + height*.051*(1-wide),
    y: height*(.330 + .175*wide),
    horizon: height*.173*(.78 + .48*wide)
  };
}

const signaturePhrases = ['Cha-ching', 'The Weekend', 'I love AI', 'building cool shit', 'finance larp'];
const interests = [
  ...signaturePhrases, 'AI / ML', 'FINANCE', 'CASE COMPETITIONS', 'MARKETS',
  'STRATEGY', 'COMPUTER SCIENCE', 'MACHINE LEARNING', 'CASECOMPTARDS', 'ALGORITHMS'
];
const headingElement = document.querySelector('.title h1');
const mast = document.querySelector('.scene .mast');
const lanes = [.23, .71, .41, .86, .54];
let laneIndex = 0;
let signal = null;
let wordsLeft = [...signaturePhrases];
let nextSignal = .65;
let interestsUnlocked = false;

function launchSignal(time) {
  if (!wordsLeft.length) wordsLeft = [...interests];
  const [word] = wordsLeft.splice(Math.floor(Math.random() * wordsLeft.length), 1);
  signal = { word, start: time, duration: 4.6 + Math.random() * .8, lane: lanes[laneIndex] };
  laneIndex = (laneIndex+1) % lanes.length;
  nextSignal = time + signal.duration + .9 + Math.random() * .7;
}

function traceCurve(points, samples) {
  const [a, b, c, d] = points;
  for (let i = samples.length ? 1 : 0; i <= 24; i++) {
    const t = i/24;
    const u = 1-t;
    const x = u*u*u*a.x + 3*u*u*t*b.x + 3*u*t*t*c.x + t*t*t*d.x;
    const y = u*u*u*a.y + 3*u*u*t*b.y + 3*u*t*t*c.y + t*t*t*d.y;
    const last = samples.at(-1);
    const distance = last ? last.distance + Math.hypot(x-last.x, y-last.y) : 0;
    samples.push({ x, y, distance });
  }
}

function signalPath(home, start, ceiling) {
  const radius = home.horizon;
  const shoulder = { x: Math.max(home.x*.46, home.x-2.24*radius), y: Math.min(ceiling,home.y-.46*radius) };
  const crest = Math.min(ceiling-.15*radius,home.y-.96*radius);
  const inward = { x: home.x-.22*radius, y: Math.min(ceiling,home.y-.68*radius) };
  const points = [];
  traceCurve([start,
    { x: start.x+(shoulder.x-start.x)*.41, y: start.y },
    { x: shoulder.x-.33*radius, y: Math.min(ceiling,shoulder.y+.17*radius) },
    shoulder
  ], points);
  traceCurve([shoulder,
    { x: shoulder.x+.44*radius, y: shoulder.y-.23*radius },
    { x: home.x-1.04*radius, y: crest },
    inward
  ], points);
  return points;
}

function pointOnSignalPath(path, distance) {
  const index = path.findIndex(point => point.distance >= distance);
  if (index <= 0) return null;
  const before = path[index-1];
  const after = path[index];
  const t = (distance-before.distance)/(after.distance-before.distance);
  const dx = after.x-before.x;
  const dy = after.y-before.y;
  return { x: before.x+dx*t, y: before.y+dy*t, angle: Math.atan2(dy,dx) };
}

function drawInterests(time, home, visible, scrollProgress) {
  if (!interestContext) return;
  const ctx = interestContext;
  if (!visible) {
    interestCanvas.hidden = true;
    signal = null;
    nextSignal = time + .65;
    return;
  }
  interestCanvas.hidden = false;
  const width = interestCanvas.clientWidth;
  const height = interestCanvas.clientHeight;
  if (!width || !height) return;
  const ratio = Math.min(devicePixelRatio, 1.3, 1500/width);
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  if (interestCanvas.width !== pixelWidth || interestCanvas.height !== pixelHeight) {
    interestCanvas.width = pixelWidth;
    interestCanvas.height = pixelHeight;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (time >= nextSignal) launchSignal(time);
  if (!signal) return;
  const age = (time-signal.start)/signal.duration;
  if (age >= 1) {
    signal = null;
    return;
  }

  const fontSize = Math.min(17, Math.max(12, width*.014));
  const top = interestCanvas.getBoundingClientRect().top;
  const ceiling = headingElement.getBoundingClientRect().top-top-fontSize;
  const upper = Math.min(ceiling-fontSize, Math.max(height*.12, mast.getBoundingClientRect().bottom-top+fontSize));
  const startY = upper + (ceiling-upper)*signal.lane;
  ctx.font = '600 ' + fontSize + 'px Oxanium, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const letters = Array.from(signal.word, glyph => ({ glyph, width: ctx.measureText(glyph).width }));
  const textWidth = letters.reduce((length, letter) => length+letter.width, 0);
  const path = signalPath(home, { x: -textWidth*.66-8, y: startY }, ceiling);
  const pathLength = path.at(-1).distance;
  const travel = .60*age+.40*age*age;
  const head = pathLength*travel;
  const fade = smoothstep(.02,.13,age)*(1-smoothstep(.91,1,age))*(1-smoothstep(.02,.20,scrollProgress));

  ctx.save();
  ctx.beginPath();
  ctx.rect(0,0,width,Math.max(0,ceiling+fontSize*.55));
  ctx.clip();
  ctx.fillStyle = '#ffe3b8';
  ctx.strokeStyle = '#29150e';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.5;
  ctx.shadowColor = '#e9973baa';
  let offset = -textWidth/2;
  const stretch = smoothstep(.51,.89,travel);
  for (const { glyph, width: advance } of letters) {
    const position = pointOnSignalPath(path, head+(offset+advance/2)*(1+1.35*stretch));
    offset += advance;
    if (!position || glyph === ' ') continue;
    const radial = Math.hypot(position.x-home.x,position.y-home.y);
    const absorbed = smoothstep(home.horizon*.80,home.horizon*1.12,radial);
    if (absorbed <= .01) continue;
    ctx.save();
    ctx.translate(position.x,position.y);
    ctx.rotate(position.angle);
    ctx.scale(1+1.28*stretch,1-.67*stretch);
    ctx.globalAlpha = fade*absorbed*.91;
    ctx.shadowBlur = 5+stretch*9;
    ctx.strokeText(glyph,0,0);
    ctx.fillText(glyph,0,0);
    ctx.restore();
  }
  ctx.restore();
}

function returnToSurface() {
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  window.scrollTo({ top: 0, behavior: 'instant' });
  descent.focus({ preventScroll: true });
  lastScroll = 0;
}

function updateReturn(now, usable) {
  if (!returnTrip) return null;
  const root = document.documentElement;
  if (returnTrip.lastFrame !== null) {
    // A dropped frame should not skip over either side of the handoff.
    returnTrip.elapsed += Math.min(70, now-returnTrip.lastFrame);
  }
  returnTrip.lastFrame = now;
  const t = reduced.matches ? 1 : Math.min(1, returnTrip.elapsed/returnDuration);
  root.classList.toggle('returning-fallback', !usable);
  root.style.setProperty('--return-interior', 1-smoothstep(0, .32, t));
  root.style.setProperty('--return-hero', smoothstep(.64, 1, t));
  root.style.setProperty('--return-cover', smoothstep(.04, .41, t)*(1-smoothstep(.62, 1, t)));

  if (t >= .50 && !returnTrip.arrived) {
    returnTrip.arrived = true;
    returnToSurface();
  }
  if (t >= 1) {
    returnTrip = null;
    root.classList.remove('returning', 'returning-fallback');
    for (const property of ['--return-interior', '--return-hero', '--return-cover']) {
      root.style.removeProperty(property);
    }
    return null;
  }

  const flight = smoothstep(.09, .93, t);
  return { progress: 1-flight, depth: returnTrip.depth*(1-flight) };
}

function render(now) {
  frame = 0;
  const usable = shader && !gl.isContextLost();
  const returning = updateReturn(now, usable);
  const bounds = descent.getBoundingClientRect();
  const travel = Math.max(1, bounds.height - scene.clientHeight);
  const inside = bounds.bottom <= scene.clientHeight;
  const progress = reduced.matches ? Number(inside) : Math.min(1, Math.max(0, -bounds.top / travel));
  const depth = reduced.matches ? 0 : Math.max(0, scene.clientHeight - bounds.bottom) / scene.clientHeight;
  const animating = !reduced.matches && (returning || progress < .83) && !document.hidden;
  document.body.classList.toggle('within', inside);
  descent.style.setProperty('--progress', progress);

  const typing = animating && !returning && progress <= .008;
  if (typing && lastNameTick !== null) nameTime += Math.min(100, now - lastNameTick);
  lastNameTick = typing ? now : null;
  if (typing || reduced.matches) {
    updateSubtitle(reduced.matches ? Infinity : nameTime);
    const name = reduced.matches ? fullName : nameAt(nameTime);
    if (typedName.textContent !== name) {
      typedName.textContent = name;
      heroReady = false;
    }
  }

  if (usable) {
    const maxWidth = returning ? 960 : 1380;
    const maxHeight = returning ? 580 : 800;
    const ratio = Math.min(1, devicePixelRatio, maxWidth / canvas.clientWidth, maxHeight / canvas.clientHeight);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      heroReady = false;
    }
    gl.viewport(0, 0, width, height);
    if (!reduced.matches && progress > .008 && progress < .76 && !heroReady) heroReady = paintHero(ratio);
  }

  const blend = usable && heroReady && !returning && !reduced.matches ? Math.min(1, Math.max(0, (progress-.008)/.044)) : 0;
  const fallback = usable && progress < .75 ? 1 : Math.max(0, 1-progress*1.8);
  descent.style.setProperty('--hero-opacity', reduced.matches ? 1 : (1-blend)*fallback);
  for (const group of heroContents) group.inert = !reduced.matches && (Boolean(returning) || blend >= .99 || progress > .6);
  orbitTime += animating ? Math.min(.05, (now-lastDraw)/1000) : 0;
  lastDraw = now;
  const width = canvas.clientWidth || scene.clientWidth;
  const height = canvas.clientHeight || scene.clientHeight;
  const home = openingCenter(width, height);
  const showInterests = interestsUnlocked && !returning && !reduced.matches && progress < .20;
  drawInterests(orbitTime,home,showInterests,progress);
  if (!usable) {
    if (typing || returning || showInterests) schedule();
    return;
  }

  gl.uniform2f(shader.size, canvas.width, canvas.height);
  gl.uniform2f(shader.home, home.x/width, 1-home.y/height);
  gl.uniform1f(shader.progress, returning?.progress ?? progress);
  gl.uniform1f(shader.depth, returning?.depth ?? depth);
  gl.uniform1f(shader.orbitTime, orbitTime);
  gl.uniform1f(shader.overlay, blend);
  if (pointerLens && !reduced.matches) {
    gl.uniform3f(shader.cursorLens, pointerLens.x / canvas.clientWidth,
      1 - pointerLens.y / canvas.clientHeight, pointerLens.radius / canvas.clientHeight);
  } else {
    gl.uniform3f(shader.cursorLens, 0, 0, 0);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (animating) schedule();
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(render);
}
let lastScroll = scrollY;
addEventListener('scroll', () => {
  const y = scrollY;
  const page = document.scrollingElement;
  const reachedEnd = y > lastScroll && page.scrollHeight - page.clientHeight - y <= 2;
  if (reachedEnd) interestsUnlocked = true;
  if (!returnTrip && !reduced.matches && reachedEnd) {
    const height = scene.clientHeight;
    const bottom = descent.getBoundingClientRect().bottom;
    returnTrip = { elapsed: 0, lastFrame: null, depth: Math.max(0, height-bottom)/height, arrived: false };
    document.documentElement.classList.add('returning');
  }
  lastScroll = y;
  schedule();
}, { passive: true });
function holdReturnPosition(event) {
  if (returnTrip && event.cancelable) event.preventDefault();
}
addEventListener('wheel', holdReturnPosition, { passive: false });
addEventListener('touchmove', holdReturnPosition, { passive: false });
addEventListener('resize', () => {
  heroReady = false;
  schedule();
});
document.addEventListener('visibilitychange', schedule);
document.addEventListener('cursor-lens', event => {
  pointerLens = event.detail;
  schedule();
});
document.fonts.addEventListener('loadingdone', () => {
  heroReady = false;
  schedule();
});
reduced.addEventListener('change', schedule);
schedule();
