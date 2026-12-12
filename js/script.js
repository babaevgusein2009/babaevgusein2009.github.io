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
