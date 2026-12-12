/* ==========================================================
   Huseyn Babayev — Portfolio scripts
   Shared across all pages.
   ========================================================== */
(function () {
  'use strict';

  /* ---------- Mobile navigation toggle ---------- */
  const toggle = document.querySelector('.nav__toggle');
  const menu = document.getElementById('nav-menu');

  function setMenu(open) {
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
  }

  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // Close after choosing a link (mobile)
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });

    // Close on Escape
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setMenu(false);
    });

    // Reset when resizing back to desktop
    window.matchMedia('(min-width: 721px)').addEventListener('change', function (mq) {
      if (mq.matches) setMenu(false);
    });
  }

  /* ---------- Highlight the current page in the nav ---------- */
  const current = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav__link').forEach(function (link) {
    if (link.getAttribute('href') === current) {
      link.classList.add('is-active');
      link.setAttribute('aria-current', 'page');
    }
  });

  /* ---------- Footer year ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();

/* ==========================================================
   About page — "Rover Grid Challenge"
   Drive the rover across a circuit board to power four
   resume nodes. Runs only on pages that contain #rover-board.
   ========================================================== */
(function () {
  'use strict';

  const board = document.getElementById('rover-board');
  if (!board) return;

  /* ---------- Level layout ----------
     .  open pad        #  chip (blocked)
     S  power source    A–D  resume nodes */
  const MAP = [
    'A..#....B',
    '.#.#.##..',
    '.#....#.#',
    '...#S....',
    '##.#.#.#.',
    '.....#...',
    'C.##...#D'
  ];
  const ROWS = MAP.length;
  const COLS = MAP[0].length;

  const NODES = {
    A: { num: '01', title: 'Academic Foundation' },
    B: { num: '02', title: 'Competitive Problem Solving' },
    C: { num: '03', title: 'Technical Stack & Lab Skills' },
    D: { num: '04', title: 'Teaching & Community' }
  };
  const NODE_KEYS = Object.keys(NODES);

  const DIRS = {
    up:    { dx: 0,  dy: -1, angle: 0 },
    right: { dx: 1,  dy: 0,  angle: 90 },
    down:  { dx: 0,  dy: 1,  angle: 180 },
    left:  { dx: -1, dy: 0,  angle: 270 }
  };

  const KEYS = {
    ArrowUp: 'up', w: 'up',
    ArrowRight: 'right', d: 'right',
    ArrowDown: 'down', s: 'down',
    ArrowLeft: 'left', a: 'left'
  };

  /* ---------- DOM references ---------- */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const traces = board.querySelector('.board__traces');
  const rover = board.querySelector('.rover');
  const roverInner = rover.querySelector('.rover__inner');
  const roverSvg = rover.querySelector('.rover__svg');
  const meter = document.getElementById('meter');
  const meterFill = meter.querySelector('.meter__fill');
  const meterText = document.getElementById('meter-text');
  const statusEl = document.getElementById('game-status');
  const moveCountEl = document.getElementById('move-count');
  const completeLink = document.getElementById('complete-link');
  const soundBtn = document.getElementById('sound-toggle');
  const gameSection = document.getElementById('game');

  traces.setAttribute('viewBox', '0 0 ' + COLS + ' ' + ROWS);

  /* ---------- Build the board ---------- */
  const cells = [];
  let start = { x: 0, y: 0 };

  MAP.forEach(function (row, y) {
    cells[y] = [];
    row.split('').forEach(function (ch, x) {
      const cell = document.createElement('div');
      cell.className = 'cell';

      if (ch === '#') {
        cell.classList.add('cell--chip');
        cell.innerHTML = '<span class="chip"></span>';
      } else if (ch === 'S') {
        cell.classList.add('cell--start', 'is-visited');
        cell.innerHTML = '<span class="start-pad">PWR</span>';
        start = { x: x, y: y };
      } else if (NODES[ch]) {
        cell.classList.add('cell--node');
        cell.dataset.node = ch;
        cell.innerHTML = '<span class="node-pad">' + NODES[ch].num + '</span>';
      }

      board.insertBefore(cell, traces);
      cells[y][x] = cell;
    });
  });

  /* ---------- Sound (Web Audio, no files) ---------- */
  let audioCtx = null;
  let soundOn = true;

  function tone(freq, duration, type, volume, delay) {
    if (!soundOn) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t = audioCtx.currentTime + (delay || 0);
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(volume || 0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    } catch (err) {
      soundOn = false; // Audio unavailable; fail silently.
    }
  }

  const sfx = {
    step: function () { tone(440, 0.05, 'triangle', 0.03); },
    bump: function () { tone(110, 0.14, 'sawtooth', 0.04); },
    node: function () {
      [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.18, 'sine', 0.06, i * 0.07); });
    },
    complete: function () {
      [392, 523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.28, 'triangle', 0.05, i * 0.09); });
    }
  };

  /* ---------- Game state ---------- */
  let pos, angle, moves, powered, edges;

  function placeRover() {
    rover.style.transform = 'translate(' + pos.x * 100 + '%, ' + pos.y * 100 + '%)';
    roverSvg.style.transform = 'rotate(' + angle + 'deg)';
  }

  function faceTowards(target) {
    // Rotate the shortest way round so the turn animates cleanly.
    const current = ((angle % 360) + 360) % 360;
    let delta = target - current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    angle += delta;
  }

  function isOpen(x, y) {
    return x >= 0 && y >= 0 && x < COLS && y < ROWS && MAP[y][x] !== '#';
  }

  function drawTrace(x1, y1, x2, y2) {
    const key = [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)].join(',');
    if (edges.has(key)) return;
    edges.add(key);

    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', x1 + 0.5);
    line.setAttribute('y1', y1 + 0.5);
    line.setAttribute('x2', x2 + 0.5);
    line.setAttribute('y2', y2 + 0.5);
    line.setAttribute('pathLength', '1');
    line.setAttribute('class', 'trace');
    traces.appendChild(line);
  }

  function setStatus(text) {
    statusEl.textContent = text;
  }

  function updateMeter() {
    const count = powered.size;
    const pct = Math.round((count / NODE_KEYS.length) * 100);
    meterFill.style.width = pct + '%';
    meter.setAttribute('aria-valuenow', String(count));
    meterText.textContent = count + ' / ' + NODE_KEYS.length + ' nodes · ' + pct + '%';

    const done = count === NODE_KEYS.length;
    board.classList.toggle('is-complete', done);
    completeLink.hidden = !done;
  }

  function setPanel(key, unlocked) {
    const panel = document.getElementById('node-' + key);
    const led = document.querySelector('.led[data-led="' + key + '"]');
    const cell = board.querySelector('.cell--node[data-node="' + key + '"]');
    if (!panel) return;

    panel.classList.toggle('is-locked', !unlocked);
    panel.classList.toggle('is-unlocked', unlocked);
    panel.querySelector('.node-panel__status').textContent = unlocked ? 'Online' : 'Locked';
    panel.querySelector('.node-panel__body').hidden = !unlocked;
    panel.querySelector('.node-panel__hint').hidden = unlocked;
    if (led) led.classList.toggle('is-on', unlocked);
    if (cell) cell.classList.toggle('is-powered', unlocked);
  }

  function powerNode(key, quiet) {
    if (powered.has(key)) return false;
    powered.add(key);
    setPanel(key, true);
    updateMeter();

    if (!quiet) {
      if (powered.size === NODE_KEYS.length) {
        sfx.complete();
        setStatus('All 4 nodes online. Full resume unlocked in ' + moves + ' moves.');
      } else {
        sfx.node();
        setStatus('Node ' + NODES[key].num + ' online: ' + NODES[key].title + ' unlocked.');
      }
    }
    return true;
  }

  function move(dirName) {
    const dir = DIRS[dirName];
    const nx = pos.x + dir.dx;
    const ny = pos.y + dir.dy;

    faceTowards(dir.angle);

    if (!isOpen(nx, ny)) {
      placeRover();
      roverInner.classList.remove('is-bumping');
      void roverInner.offsetWidth; // restart the animation
      roverInner.classList.add('is-bumping');
      sfx.bump();
      return;
    }

    drawTrace(pos.x, pos.y, nx, ny);
    pos = { x: nx, y: ny };
    moves += 1;
    moveCountEl.textContent = moves;
    cells[ny][nx].classList.add('is-visited');
    placeRover();

    const tile = MAP[ny][nx];
    if (!(NODES[tile] && powerNode(tile))) sfx.step();
  }

  function reset() {
    pos = { x: start.x, y: start.y };
    angle = 0;
    moves = 0;
    powered = new Set();
    edges = new Set();

    traces.innerHTML = '';
    moveCountEl.textContent = '0';
    cells.forEach(function (row) {
      row.forEach(function (cell) {
        if (!cell.classList.contains('cell--start')) cell.classList.remove('is-visited');
      });
    });
    NODE_KEYS.forEach(function (key) { setPanel(key, false); });
    updateMeter();
    placeRover();
    setStatus('Rover ready. Use the arrow keys, WASD, or the pad below.');
  }

  function unlockAll() {
    const newlyPowered = NODE_KEYS.filter(function (key) { return powerNode(key, true); });
    if (newlyPowered.length) sfx.complete();
    setStatus('Quick Resume View: all 4 nodes online.');
    const first = document.getElementById('node-A');
    if (first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- Input ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const dir = KEYS[key];
    if (!dir) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;

    // Only steer while the board is on screen, so the keys still scroll elsewhere.
    const rect = gameSection.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;

    e.preventDefault();
    move(dir);
  });

  document.querySelectorAll('.dpad__btn').forEach(function (btn) {
    btn.addEventListener('click', function () { move(btn.dataset.dir); });
  });

  document.getElementById('unlock-all').addEventListener('click', unlockAll);
  document.getElementById('reset-game').addEventListener('click', reset);

  soundBtn.addEventListener('click', function () {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.setAttribute('aria-label', soundOn ? 'Sound on' : 'Sound off');
    soundBtn.textContent = soundOn ? '🔊' : '🔇';
  });

  reset();
})();

/* ==========================================================
   Projects page — scroll-reveal animations
   ========================================================== */
(function () {
  'use strict';

  const items = document.querySelectorAll('.reveal');
  if (!items.length) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('is-visible'); });
    return;
  }

  // Stagger siblings (e.g. photo then video) slightly.
  items.forEach(function (el) {
    const siblings = Array.prototype.filter.call(el.parentElement.children, function (c) {
      return c.classList.contains('reveal');
    });
    el.style.transitionDelay = siblings.indexOf(el) * 90 + 'ms';
  });

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  items.forEach(function (el) { observer.observe(el); });
})();

/* ==========================================================
   Projects page — NOT & XOR Logic Gate Simulator
   ========================================================== */
(function () {
  'use strict';

  const lab = document.getElementById('gate-lab');
  if (!lab) return;

  const NOTE_NOT_XOR = 'I built the <strong>NOT gate</strong> in Team 48\'s hardware lab. ' +
    '<strong>XOR</strong> is added here to compare single-input inversion with exclusive-OR logic.';

  const GATES = {
    not: {
      name: 'NOT',
      inputs: ['a'],
      evaluate: function (s) { return 1 - s.a; },
      expr: 'Y = <span class="overline">A</span>',
      rule: 'The output is the opposite of the input.',
      note: NOTE_NOT_XOR
    },
    or: {
      name: 'OR',
      inputs: ['a', 'b'],
      evaluate: function (s) { return s.a | s.b; },
      expr: 'Y = A + B',
      rule: 'The output is 1 when at least one input is 1.',
      note: 'Team 48 also constructed the <strong>OR gate</strong> in our hardware lab. ' +
        'Unlike XOR, OR stays at 1 when both inputs are 1.'
    },
    xor: {
      name: 'XOR',
      inputs: ['a', 'b'],
      evaluate: function (s) { return s.a ^ s.b; },
      expr: 'Y = A ⊕ B',
      rule: 'The output is 1 when exactly one input is 1.',
      note: NOTE_NOT_XOR
    }
  };

  const tabs = lab.querySelectorAll('.gate-tab');
  const panel = document.getElementById('gate-panel');
  const inputA = document.getElementById('gate-a');
  const inputB = document.getElementById('gate-b');
  const wrapB = document.getElementById('gate-b-wrap');
  const hintB = document.getElementById('gate-b-hint');
  const valueA = document.getElementById('gate-a-value');
  const valueB = document.getElementById('gate-b-value');
  const output = document.getElementById('gate-output');
  const valueY = document.getElementById('gate-y');
  const exprEl = document.getElementById('gate-expr');
  const ruleEl = document.getElementById('gate-rule');
  const noteEl = document.getElementById('gate-note');
  const truthTitle = document.getElementById('gate-truth-title');
  const truthHead = document.getElementById('gate-truth-head');
  const truthBody = document.getElementById('gate-truth-body');
  const diagrams = {};
  lab.querySelectorAll('[data-diagram]').forEach(function (el) { diagrams[el.dataset.diagram] = el; });

  let current = 'not';

  function readInputs() {
    return { a: inputA.checked ? 1 : 0, b: inputB.checked ? 1 : 0 };
  }

  function keyFor(gate, s) {
    return gate.inputs.map(function (k) { return s[k]; }).join('');
  }

  function buildTruthTable() {
    const gate = GATES[current];
    const n = gate.inputs.length;

    truthTitle.textContent = 'Truth table · ' + gate.name;
    truthHead.innerHTML = '<tr>' + gate.inputs.concat('y').map(function (k) {
      return '<th scope="col">' + k.toUpperCase() + '</th>';
    }).join('') + '</tr>';

    truthBody.innerHTML = '';
    for (let row = 0; row < (1 << n); row++) {
      const s = {};
      gate.inputs.forEach(function (k, i) { s[k] = (row >> (n - 1 - i)) & 1; });
      const tr = document.createElement('tr');
      tr.dataset.key = keyFor(gate, s);
      tr.innerHTML = gate.inputs.map(function (k) { return '<td>' + s[k] + '</td>'; }).join('') +
        '<td>' + gate.evaluate(s) + '</td>';
      truthBody.appendChild(tr);
    }
  }

  function render() {
    const gate = GATES[current];
    const s = readInputs();
    const y = gate.evaluate(s);
    const usesB = gate.inputs.indexOf('b') !== -1;

    valueA.textContent = s.a;
    valueB.textContent = usesB ? s.b : '—';
    valueY.textContent = y;
    output.classList.toggle('is-high', y === 1);

    // Wires and nodes: blue with a glow at 1, muted grey at 0.
    diagrams[current].querySelectorAll('[data-sig]').forEach(function (group) {
      const v = group.dataset.sig === 'y' ? y : s[group.dataset.sig];
      group.classList.toggle('is-high', v === 1);
      const label = group.querySelector('.gv');
      if (label) label.textContent = v;
    });

    const key = keyFor(gate, s);
    truthBody.querySelectorAll('tr').forEach(function (tr) {
      const active = tr.dataset.key === key;
      tr.classList.toggle('is-current', active);
      if (active) tr.setAttribute('aria-current', 'true'); else tr.removeAttribute('aria-current');
    });
  }

  function selectGate(name, moveFocus) {
    current = name;
    const gate = GATES[name];
    const usesB = gate.inputs.indexOf('b') !== -1;

    tabs.forEach(function (tab) {
      const selected = tab.dataset.gate === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected) {
        panel.setAttribute('aria-labelledby', tab.id);
        if (moveFocus) tab.focus();
      }
    });

    inputB.disabled = !usesB;
    wrapB.classList.toggle('is-disabled', !usesB);
    hintB.hidden = usesB;

    Object.keys(diagrams).forEach(function (k) { diagrams[k].hidden = k !== name; });
    exprEl.innerHTML = gate.expr;
    ruleEl.textContent = gate.rule;
    // Only rewrite the note when it changes, so screen readers don't re-announce it.
    if (noteEl.innerHTML.replace(/\s+/g, ' ').trim() !== gate.note) noteEl.innerHTML = gate.note;

    buildTruthTable();
    render();
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectGate(tab.dataset.gate, false); });

    // Arrow keys move between tabs (WAI-ARIA tabs pattern).
    tab.addEventListener('keydown', function (e) {
      let next = null;
      if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
      if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      e.preventDefault();
      selectGate(tabs[next].dataset.gate, true);
    });
  });

  inputA.addEventListener('change', render);
  inputB.addEventListener('change', render);

  selectGate('not', false);
})();

/* ==========================================================
   Projects page — EV3 Line-Follower Canvas Simulation
   ========================================================== */
(function () {
  'use strict';

  const canvas = document.getElementById('ev3-canvas');
  if (!canvas) return;

  /* ---------- Simulation core (no DOM access) ---------- */
  const W = 760;                      // logical canvas size
  const H = 420;
  const CX = 380;                     // track centre
  const CY = 210;
  const TRACK_A = 310;                // lemniscate size
  const TRACK_SY = 1.45;              // vertical stretch
  const N = 900;                      // track sample points
  const LINE_HALF = 10;               // half the line width (px)
  const PATCH = 34;                   // half-size of the wide black intersection
  const SPOT = 8;                     // sensor spot radius: softens the edge reading
  const SENSOR_AHEAD = 28;            // sensor distance in front of the axle
  const AXLE = 36;                    // distance between wheels
  const VMAX = 200;                   // px/s at 100% motor power
  const BASE = 42;                    // base motor power %
  const KP = 0.6;
  const KD = 0.012;
  const D_FILTER = 0.3;               // low-pass on the derivative term
  const CTRL_DT = 0.01;               // controller runs at 100 Hz
  const STEP_DT = 1 / 240;            // physics step
  const TARGET = 50;                  // edge brightness set point

  const PX = new Float32Array(N);
  const PY = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = (2 * Math.PI * i) / N;
    const s = Math.sin(t);
    const c = Math.cos(t);
    const d = 1 + s * s;
    PX[i] = CX + (TRACK_A * c) / d;
    PY[i] = CY + (TRACK_SY * TRACK_A * s * c) / d;
  }

  function distToLine(x, y) {
    let best = Infinity;
    for (let i = 0; i < N; i++) {
      const dx = PX[i] - x;
      const dy = PY[i] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  }

  // Reflected light: ~4 on black, ~96 on white, smooth across the line edge.
  function brightness(x, y) {
    if (Math.abs(x - CX) < PATCH && Math.abs(y - CY) < PATCH) return 4;
    let u = (distToLine(x, y) - (LINE_HALF - SPOT)) / (2 * SPOT);
    u = Math.max(0, Math.min(1, u));
    u = u * u * (3 - 2 * u);
    return 4 + 92 * u;
  }

  function clampPower(p) { return Math.max(-100, Math.min(100, p)); }

  function createRobot() {
    const i0 = Math.floor(N / 8);
    let tx = PX[i0 + 1] - PX[i0];
    let ty = PY[i0 + 1] - PY[i0];
    const len = Math.hypot(tx, ty);
    tx /= len;
    ty /= len;
    // Put the sensor on the right-hand edge of the line, facing along the track.
    const sx = PX[i0] - LINE_HALF * ty;
    const sy = PY[i0] + LINE_HALF * tx;
    return {
      x: sx - SENSOR_AHEAD * tx,
      y: sy - SENSOR_AHEAD * ty,
      th: Math.atan2(ty, tx),
      left: BASE,
      right: BASE,
      corr: 0,
      bright: TARGET,
      mode: 'follow',
      ctrlAcc: 0,
      ePrev: null,
      dFilt: 0,
      dark: 0
    };
  }

  function sensorPos(r) {
    return { x: r.x + SENSOR_AHEAD * Math.cos(r.th), y: r.y + SENSOR_AHEAD * Math.sin(r.th) };
  }

  function stepRobot(r) {
    r.ctrlAcc += STEP_DT;
    if (r.ctrlAcc >= CTRL_DT) {
      r.ctrlAcc -= CTRL_DT;
      const s = sensorPos(r);
      const b = brightness(s.x, s.y);
      let e = TARGET - b;
      r.bright = b;

      if (r.mode === 'follow') {
        r.dark = b < 10 ? r.dark + 1 : 0;
        if (r.dark >= 2) {
          // Solid black under the sensor: the wide intersection. Hold course.
          r.mode = 'cross';
          r.corr = 0;
        } else {
          const raw = r.ePrev === null ? 0 : (e - r.ePrev) / CTRL_DT;
          r.dFilt += D_FILTER * (raw - r.dFilt);
          r.corr = KP * e + KD * r.dFilt;
        }
      } else {
        r.corr = 0;
        if (b > 30) {
          // Edge found again: resume PD control without a derivative kick.
          r.mode = 'follow';
          r.dark = 0;
          r.dFilt = 0;
          e = TARGET - b;
        }
      }
      r.ePrev = e;
      r.left = clampPower(BASE + r.corr);
      r.right = clampPower(BASE - r.corr);
    }

    const vl = (r.left / 100) * VMAX;
    const vr = (r.right / 100) * VMAX;
    const v = (vl + vr) / 2;
    r.x += v * Math.cos(r.th) * STEP_DT;
    r.y += v * Math.sin(r.th) * STEP_DT;
    r.th += ((vl - vr) / AXLE) * STEP_DT;
  }
  /* ---------- End of simulation core ---------- */

  const ctx = canvas.getContext('2d');
  const playBtn = document.getElementById('ev3-play');
  const resetBtn = document.getElementById('ev3-reset');
  const speedInput = document.getElementById('ev3-speed');
  const speedOut = document.getElementById('ev3-speed-out');
  const tm = {
    bright: document.getElementById('tm-bright'),
    brightBar: document.getElementById('tm-bright-bar'),
    left: document.getElementById('tm-left'),
    leftBar: document.getElementById('tm-left-bar'),
    right: document.getElementById('tm-right'),
    rightBar: document.getElementById('tm-right-bar'),
    corr: document.getElementById('tm-corr'),
    mode: document.getElementById('tm-mode')
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const trackPath = new Path2D();
  for (let i = 0; i < N; i++) {
    if (i === 0) trackPath.moveTo(PX[i], PY[i]); else trackPath.lineTo(PX[i], PY[i]);
  }
  trackPath.closePath();

  let robot = createRobot();
  let trail = [];
  let playing = !reduceMotion;
  let speed = 1;
  let acc = 0;
  let last = 0;
  let lastTelemetry = 0;
  let stepCount = 0;
  let rafId = null;
  let scale = 1;

  function sizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    scale = canvas.width / W;
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawRobot(r, now) {
    const s = sensorPos(r);

    // Red light spot on the mat
    const pulse = 0.85 + 0.15 * Math.sin(now / 180);
    const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 18);
    glow.addColorStop(0, 'rgba(255, 45, 45, ' + 0.75 * pulse + ')');
    glow.addColorStop(0.45, 'rgba(255, 45, 45, ' + 0.3 * pulse + ')');
    glow.addColorStop(1, 'rgba(255, 45, 45, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.th);

    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
    roundRect(-31, -21, 46, 46, 8);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#1f2937';
    roundRect(-12, -AXLE / 2 - 5, 24, 10, 3);
    ctx.fill();
    roundRect(-12, AXLE / 2 - 5, 24, 10, 3);
    ctx.fill();
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 1;
    for (let k = -9; k <= 9; k += 4.5) {
      ctx.beginPath();
      ctx.moveTo(k, -AXLE / 2 - 5); ctx.lineTo(k, -AXLE / 2 + 5);
      ctx.moveTo(k, AXLE / 2 - 5); ctx.lineTo(k, AXLE / 2 + 5);
      ctx.stroke();
    }

    // Rear caster
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(-26, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    // Brick body
    ctx.fillStyle = '#f1f5f9';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    roundRect(-32, -13, 44, 26, 5);
    ctx.fill();
    ctx.stroke();

    // Screen and buttons
    ctx.fillStyle = '#1e293b';
    roundRect(-25, -8, 16, 16, 2);
    ctx.fill();
    ctx.fillStyle = '#059669';
    ctx.fillRect(-23, -6, 12, 2);
    ctx.fillStyle = '#cbd5e1';
    roundRect(-4, -7, 10, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(1, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Sensor arm and colour sensor
    ctx.fillStyle = '#64748b';
    ctx.fillRect(12, -2.5, SENSOR_AHEAD - 16, 5);
    ctx.fillStyle = '#111827';
    roundRect(SENSOR_AHEAD - 5, -5, 10, 10, 2);
    ctx.fill();
    ctx.shadowColor = 'rgba(255, 40, 40, 0.9)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ff3b3b';
    ctx.beginPath();
    ctx.arc(SENSOR_AHEAD, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function draw(now) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    // Test mat: white drafting surface with a faint blueprint grid
    ctx.fillStyle = '#fdfdfb';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(15, 41, 74, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 40; x < W; x += 40) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
    for (let y = 40; y < H; y += 40) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
    ctx.stroke();

    // Navy registration marks in the corners
    ctx.strokeStyle = '#0f294a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    [[14, 14, 1, 1], [W - 14, 14, -1, 1], [14, H - 14, 1, -1], [W - 14, H - 14, -1, -1]].forEach(function (c) {
      ctx.moveTo(c[0], c[1] + 20 * c[3]);
      ctx.lineTo(c[0], c[1]);
      ctx.lineTo(c[0] + 20 * c[2], c[1]);
    });
    ctx.stroke();

    // Track and intersection
    ctx.strokeStyle = '#151a22';
    ctx.lineWidth = LINE_HALF * 2;
    ctx.lineJoin = 'round';
    ctx.stroke(trackPath);
    ctx.fillStyle = '#151a22';
    roundRect(CX - PATCH, CY - PATCH, PATCH * 2, PATCH * 2, 4);
    ctx.fill();

    // Sensor trail
    if (trail.length > 1) {
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(trail[0].x, trail[0].y);
      for (let i = 1; i < trail.length; i++) ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }

    drawRobot(robot, now);
  }

  function updateTelemetry() {
    const b = Math.round(robot.bright);
    tm.bright.textContent = b;
    tm.brightBar.style.width = b + '%';
    tm.left.textContent = Math.round(robot.left) + '%';
    tm.leftBar.style.width = Math.abs(robot.left) + '%';
    tm.right.textContent = Math.round(robot.right) + '%';
    tm.rightBar.style.width = Math.abs(robot.right) + '%';
    tm.corr.textContent = (robot.corr > 0 ? '+' : '') + robot.corr.toFixed(1);
    const crossing = robot.mode === 'cross';
    tm.mode.textContent = crossing ? 'Intersection: holding course' : 'Following edge';
    tm.mode.classList.toggle('is-cross', crossing);
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;

    if (playing) {
      acc += dt * speed;
      let steps = 0;
      while (acc >= STEP_DT && steps < 200) {
        stepRobot(robot);
        acc -= STEP_DT;
        steps++;
        if (++stepCount % 6 === 0) {
          trail.push(sensorPos(robot));
          if (trail.length > 260) trail.shift();
        }
      }
    }

    draw(now);
    if (now - lastTelemetry > 100) {
      updateTelemetry();
      lastTelemetry = now;
    }
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (rafId !== null) return;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function setPlaying(value) {
    playing = value;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(playing));
  }

  playBtn.addEventListener('click', function () { setPlaying(!playing); });

  resetBtn.addEventListener('click', function () {
    robot = createRobot();
    trail = [];
    acc = 0;
    updateTelemetry();
    draw(performance.now());
  });

  speedInput.addEventListener('input', function () {
    speed = Number(speedInput.value);
    speedOut.textContent = (Number.isInteger(speed * 2) ? speed.toFixed(1) : speed.toFixed(2)) + '×';
  });

  window.addEventListener('resize', function () {
    sizeCanvas();
    draw(performance.now());
  });

  sizeCanvas();
  setPlaying(playing);
  updateTelemetry();
  draw(performance.now());

  // Run the animation loop only while the simulation is visible.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) start(); else stop();
    }).observe(canvas);
  } else {
    start();
  }
})();
