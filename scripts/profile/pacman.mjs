import { FULL } from './cards.mjs';
import { card, n } from './svg.mjs';

const STEP = 0.17; // seconds for one square
const PITCH = 14.8, CELL = 11.4, TOP = 26;

function random(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function simulate(weeks) {
  const food = new Map();
  weeks.forEach((w, x) => w.forEach((d) => d.count > 0 && food.set(`${x},${d.weekday}`, [x, d.weekday])));
  const columns = weeks.length, next = random(food.size * 7919 + 17);
  const eaters = [[0, 1], [Math.floor(columns * 0.45), 5], [columns - 1, 3]].map(([x, y]) => ({ x, y, path: [[x, y]] }));
  const ghosts = [[6, 4], [Math.floor(columns * 0.3), 0], [Math.floor(columns * 0.62), 2], [columns - 8, 6]]
    .map(([x, y], i) => ({ x, y, path: [[x, y]], prey: i % eaters.length }));
  const eaten = new Map();
  const distance = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  for (let t = 0; t < 420 && food.size; t++) {
    const taken = new Set();
    for (const e of eaters) {
      const here = [e.x, e.y];
      let goal = null, best = Infinity;
      for (const [key, cell] of food) {
        const d = distance(here, cell) + (taken.has(key) ? 20 : 0);
        if (d < best) { best = d; goal = cell; }
      }
      if (goal) {
        taken.add(`${goal[0]},${goal[1]}`);
        if (goal[0] !== e.x) e.x += Math.sign(goal[0] - e.x);
        else if (goal[1] !== e.y) e.y += Math.sign(goal[1] - e.y);
      }
      e.path.push([e.x, e.y]);
      const key = `${e.x},${e.y}`;
      if (food.delete(key)) eaten.set(key, t + 1);
    }
    for (const g of ghosts) {
      const prey = eaters[g.prey];
      const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [g.x + dx, g.y + dy])
        .filter(([x, y]) => x >= 0 && y >= 0 && x < columns && y < 7);
      const gap = distance([g.x, g.y], [prey.x, prey.y]);
      options.sort((a, b) => distance(a, [prey.x, prey.y]) - distance(b, [prey.x, prey.y]));
      // Ghosts chase, but never catch: up close they wander off.
      const pick = gap <= 3 ? options.at(-1) : next() < 0.72 ? options[0] : options[Math.floor(next() * options.length)];
      [g.x, g.y] = pick;
      g.path.push([g.x, g.y]);
    }
  }
  return { eaters, ghosts, eaten, steps: Math.max(1, eaters[0].path.length - 1) };
}

export function pacman(theme, { weeks }) {
  const { eaters, ghosts, eaten, steps } = simulate(weeks);
  const left = (FULL - weeks.length * PITCH + (PITCH - CELL)) / 2;
  const duration = steps * STEP + 3;
  const at = (step) => n(((step * STEP) / duration) * 100);
  const X = (x) => n(left + x * PITCH + CELL / 2), Y = (y) => n(TOP + y * PITCH + CELL / 2);
  let css = '', cells = '', actors = '';

  weeks.forEach((w, x) => w.forEach((d) => {
    const time = eaten.get(`${x},${d.weekday}`);
    const id = time === undefined ? '' : ` class="c${x}_${d.weekday}"`;
    cells += `<rect${id} x="${n(left + x * PITCH)}" y="${n(TOP + d.weekday * PITCH)}" width="${CELL}" height="${CELL}" rx="2.5" fill="${theme.cells[d.count ? Math.max(1, d.level) : 0]}"/>`;
    if (time !== undefined) {
      const p = Number(at(time - 0.35));
      css += `.c${x}_${d.weekday}{animation:c${x}_${d.weekday} ${n(duration)}s linear infinite}@keyframes c${x}_${d.weekday}{0%,${n(p)}%{fill:${theme.cells[Math.max(1, d.level)]}}${n(Math.min(p + 0.3, 96.5))}%,97%{fill:${theme.cells[0]}}}`;
    }
  }));

  const route = (id, path) => {
    let frames = '';
    path.forEach(([x, y], i) => {
      const before = path[i - 1], after = path[i + 1];
      const straight = before && after && x - before[0] === after[0] - x && y - before[1] === after[1] - y;
      if (!straight) frames += `${at(i)}%{transform:translate(${X(x)}px,${Y(y)}px)}`;
    });
    const end = path.at(-1);
    frames += `100%{transform:translate(${X(end[0])}px,${Y(end[1])}px)}`;
    css += `#${id}{transform:translate(${X(path[0][0])}px,${Y(path[0][1])}px);animation:${id} ${n(duration)}s linear infinite}@keyframes ${id}{${frames}}`;
  };

  ghosts.forEach((g, i) => {
    route(`g${i}`, g.path);
    const fill = [theme.accent.coral, theme.accent.blue, theme.accent.teal, theme.accent.orange][i % 4];
    actors += `<g id="g${i}"><path d="M-6.6 6.8V-.6A6.6 6.6 0 0 1 6.6-.6V6.8L4.4 4.9 2.2 6.8 0 4.9-2.2 6.8-4.4 4.9Z" fill="${fill}" stroke="${theme.surface}" stroke-width="1.6" paint-order="stroke"/>` +
      `<circle cx="-2.4" cy="-1" r="1.7" fill="${theme.surface}"/><circle cx="2.4" cy="-1" r="1.7" fill="${theme.surface}"/></g>`;
  });

  eaters.forEach((e, i) => {
    route(`p${i}`, e.path);
    let turns = '', facing = '';
    e.path.forEach(([x, y], s) => {
      const after = e.path[s + 1];
      if (!after) return;
      const dx = after[0] - x, dy = after[1] - y;
      const turn = dx < 0 ? 'scaleX(-1)' : dy > 0 ? 'rotate(90deg)' : dy < 0 ? 'rotate(-90deg)' : dx > 0 ? 'rotate(0deg)' : facing;
      if (turn && turn !== facing) { turns += `${at(s)}%{transform:${turn}}`; facing = turn; }
    });
    css += `#t${i}{animation:t${i} ${n(duration)}s step-end infinite}@keyframes t${i}{${turns}}`;
    const half = (sweep) => `<path class="${sweep ? 'up' : 'down'}" d="M-8 0A8 8 0 0 ${sweep} 8 0Z" fill="${theme.accent.amber}"/>`;
    actors += `<g id="p${i}"><circle r="9.4" fill="${theme.surface}"/><g id="t${i}">${half(1)}${half(0)}</g></g>`;
  });
  css += '.up{transform:rotate(-32deg);animation:up .3s ease-in-out infinite alternate}.down{transform:rotate(32deg);animation:down .3s ease-in-out infinite alternate}@keyframes up{to{transform:rotate(-3deg)}}@keyframes down{to{transform:rotate(3deg)}}';

  return card({
    width: FULL, height: Math.round(TOP * 2 + 7 * PITCH - (PITCH - CELL)), theme, css,
    title: 'Pac-Men eat the contribution graph while ghosts chase them', body: cells + actors,
  });
}
