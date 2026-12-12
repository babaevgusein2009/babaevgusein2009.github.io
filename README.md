# babaevgusein2009.github.io

Personal portfolio of **Huseyn Babayev**, an Electrical Engineering student at ADA University
(School of Information Technologies and Engineering).

**Live site:** [https://babaevgusein2009.github.io](https://babaevgusein2009.github.io)

The site is hand-written HTML, CSS, and JavaScript with no frameworks or build step. GitHub Pages
serves the files as they are. The only external resources are Google Fonts (Space Grotesk, Plus Jakarta Sans, IBM Plex Mono)
and the YouTube embeds.

---

## Design: Swiss hardware / technical blueprint

Every page shares a light, drafting-table look defined by tokens at the top of `css/style.css`:

| Role | Colour |
| --- | --- |
| Drafting-paper background | `#f6f7f2` (with a faint slate graph-paper grid) |
| Equipment panels | `#ffffff`, 1px `#cbd5e1` technical borders, chamfered corners |
| Headings and structure | Prussian / blueprint navy `#0f294a` |
| Active signals, logic 1, buttons, LEDs | international safety orange `#ea580c` (`#c2410c` for orange text, for contrast) |
| Verified / online status | emerald lab green `#059669` |

- **Panels**: cards and instrument panels have 1px borders with chamfered corners. The border is
  drawn as a clipped layer, so the diagonal edges stay crisp.
- **Typography**: Space Grotesk for headings, Plus Jakarta Sans for body text, and IBM Plex Mono for
  the navbar mark (`HB // EE-LAB`), badges, node numbers, truth tables, buttons, and readouts.
- **Browser tab**: a custom SVG favicon (`images/favicon.svg`, an orange oscilloscope sine wave
  running into a connector node on a navy rounded square) and a distinct title for each page.

---

## Pages

| Page | Purpose |
| --- | --- |
| **Home** (`index.html`) | Hero section with profile photo, a short intro, and "at a glance" highlight cards and badges. |
| **About** (`about.html`) | An interactive resume: a browser mini-game that unlocks four sections of my background. |
| **Projects** (`projects.html`) | Three SITE 1101 Team 48 projects, each with a photo, an embedded YouTube video, and (for two of them) a live interactive demo. |

All pages share the same navigation bar, footer (with a GitHub link), stylesheet, and script.

---

## File structure

```
babaevgusein2009.github.io/
├── index.html        # Home: hero, intro, highlight cards
├── about.html        # About: "Rover Grid Challenge" interactive resume
├── projects.html     # Projects: Team 48 showcase + interactive labs
├── css/
│   └── style.css     # One stylesheet: design tokens, shared layout, then per-page sections
├── js/
│   └── script.js     # One script: shared nav/footer code, then self-contained page modules
├── images/
│   ├── favicon.svg   # Oscilloscope-wave tab icon (also used as the navbar logo)
│   ├── profile.jpeg  # Home page portrait
│   ├── project1.jpeg # Hardware Logic Gates
│   ├── project2.jpeg # Hour of Code
│   └── project3.jpeg # Line-Following Robot
└── README.md
```

### How the CSS and JS are organized

- **`css/style.css`** starts with design tokens (`:root` blueprint colours, fonts, radii, chamfer size), followed by
  base styles, navigation, buttons, footer, and then clearly labelled sections for the Home, About,
  and Projects pages. Each section ends with its own responsive and `prefers-reduced-motion` rules.
- **`js/script.js`** is a set of independent IIFE modules. Each page module checks for its own root
  element first and exits immediately on other pages, so one file serves the whole site safely:
  1. Mobile navigation toggle, active-page highlighting, footer year *(all pages)*
  2. Rover Grid Challenge *(About)*
  3. Scroll-reveal animations *(Projects)*
  4. NOT, OR & XOR Logic Gate Simulator *(Projects)*
  5. EV3 Line-Follower simulation *(Projects)*

---

## Interactive features and animations

### Site-wide
- **Responsive navigation**: a sticky, blurred header that collapses into an animated hamburger
  menu at 720 px and below. The current page is highlighted automatically.
- **Accessible by default**: skip-to-content link, visible focus styles, ARIA labels, and live
  regions for game status. All motion is reduced or turned off when the visitor's system asks for
  reduced motion.

### About: Rover Grid Challenge
- Drive a rover across a 9 × 7 circuit board with **arrow keys / WASD** or the **on-screen D-pad**.
- Chips block the way. The rover leaves glowing copper traces (animated SVG) behind it.
- Reaching each of the four corner **resume nodes** powers it up and unlocks a card: Academic
  Foundation, Competitive Problem Solving, Technical Stack & Lab Skills, and Teaching & Community.
- Feedback includes a **live completion meter**, node LEDs, a move counter, and sound effects
  generated with the **Web Audio API** (no audio files). Sound can be muted.
- **Quick Resume View** unlocks everything instantly. **Restart** resets the board.

### Projects
- **Scroll reveal**: sections fade and slide in as they enter the viewport (IntersectionObserver),
  with a slight stagger between photo and video.
- **Responsive media**: every project shows its photo and a 16:9 embedded YouTube player that
  scales with the layout.
- **NOT, OR & XOR Logic Gate Simulator** (Project 1)
  - Accessible tabs switch between **NOT** (input A), **OR**, and **XOR** (inputs A and B). A note
    changes with the gate: I built the NOT gate in Team 48's hardware lab, Team 48 also constructed
    the OR gate, and XOR is added for comparison.
  - Toggle switches for each input and a clear **Output Y = 0 / 1** indicator. Input B is disabled
    while NOT is selected.
  - Live SVG drawings of the standard IEEE **NOT** (triangle and inversion bubble), **OR** (curved
    back, pointed body), and **XOR** (extra input arc) symbols. Wires and nodes at 1 turn blue with a soft glow; at 0 they stay grey.
  - A **truth table** for the selected gate (2 or 4 rows) sits beside the diagram on desktop and
    highlights the active row as the inputs change.
- **EV3 Line-Follower Simulation** (Project 3)
  - A Canvas animation of a top-down robot driving a figure-eight track with a **wide black
    intersection**.
  - A glowing red sensor follows the line edge. Brightness comes from the sensor's distance to
    the line, and a **PD controller** (Kp = 0.6, Kd = 0.012, filtered derivative, 100 Hz loop) sets
    the left and right motor power. On solid black, the robot holds its course until it finds the
    edge again.
  - **Live telemetry**: sensor brightness (0–100), left/right motor power %, PD correction, and mode.
  - **Play/Pause**, **Restart**, and a **speed slider** (0.25×–3×). The physics run on a fixed time
    step, so the robot drives the same way at any speed or frame rate.
  - Animation loops run only while the widget is on screen.

---

## Technologies

- **HTML5**: semantic markup, inline SVG, `<canvas>`, responsive `<iframe>` embeds
- **CSS3**: custom properties, Grid, Flexbox, `aspect-ratio`, `clamp()`, keyframe animations,
  `backdrop-filter`, `clip-path` chamfers, layered gradient backgrounds, media queries
- **Fonts**: Space Grotesk, Plus Jakarta Sans, and IBM Plex Mono (Google Fonts)
- **JavaScript (ES6, no libraries)**: DOM APIs, Canvas 2D, SVG manipulation, Web Audio API,
  IntersectionObserver, `requestAnimationFrame`
- **Hosting**: GitHub Pages

---

## Running locally

Open `index.html` in a browser, or serve the folder (recommended):

```bash
python -m http.server 8000
# then visit http://localhost:8000
```

> YouTube embeds need the page to be served over `http(s)`. When opened directly as a `file://`
> page, the players show "Error 153". They work on GitHub Pages and on a local server.

## Customizing

- **Colours, fonts, and spacing**: edit the variables in `:root` at the top of `css/style.css`.
- **About-page maze**: edit the `MAP` rows in the Rover Grid Challenge module of `js/script.js`
  (`.` open, `#` chip, `S` start, `A`–`D` resume nodes).
- **Line-follower tuning**: adjust `KP`, `KD`, and `BASE` in the EV3 module of `js/script.js`.
