import { readFileSync } from 'node:fs';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const font = read('./font.json');
export const icons = read('./icons.json');
export const glyphs = read('./glyphs.json');

export const themes = {
  dark: {
    surface: '#25282d', border: '#393d44', line: '#31353b', text: '#e8eaed', muted: '#a3a8b1', faint: '#7f858f',
    ramp: ['#32363d', '#565c66', '#747b87', '#a0a6b1', '#d3d7dd'], strong: '#eceef1', wave: '#454d5a', shine: '#ffffff', dark: true, crest: '#4d6478',
    accent: { amber: '#e5bd6c', orange: '#e2a06f', coral: '#e08d80', green: '#85c497', teal: '#74c2ba', blue: '#83b0e0' },
    cells: ['#32363d', '#3d5f4b', '#52886a', '#6fb088', '#9ad8ad'],
  },
  light: {
    surface: '#f1f2f4', border: '#d9dce1', line: '#e2e4e8', text: '#24272c', muted: '#5b616b', faint: '#6f7580',
    ramp: ['#e0e3e7', '#bcc1c9', '#959ba6', '#69707b', '#3d424b'], strong: '#2d3138', wave: '#c6ced9', shine: '#8b919c', dark: false, crest: '#b3c6d8',
    accent: { amber: '#a87a16', orange: '#b8672a', coral: '#bf5748', green: '#3f8558', teal: '#25827a', blue: '#3a70ab' },
    cells: ['#e0e3e7', '#bfdcc8', '#8fc3a1', '#5a9d72', '#33734b'],
  },
};

// The accent that belongs to each line drawing.
const GLYPH_ACCENTS = {
  rocket: 'coral', brain: 'teal', target: 'coral', zap: 'amber', handshake: 'green', globe: 'blue', server: 'green',
  wrench: 'amber', flame: 'orange', droplet: 'blue', folder: 'teal', hand: 'amber', mail: 'coral', 'map-pin': 'coral',
  users: 'blue', star: 'amber', clock: 'blue', 'git-commit-horizontal': 'green', 'git-pull-request': 'blue',
  'circle-dot': 'coral', 'book-marked': 'teal', layers: 'teal', activity: 'green', code: 'blue', award: 'amber',
};

// Brings any brand colour into the same soft range, so many logos still read as one set. Greys stay grey.
export function soften(hex, theme) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const light = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.hypot(A, B), hue = Math.atan2(B, A);
  if (chroma < 0.03) return theme.ramp[4];
  const L = theme.dark ? Math.min(0.83, Math.max(0.71, light)) : Math.min(0.6, Math.max(0.47, light)), C = Math.min(0.105, chroma * 0.75);
  const a = C * Math.cos(hue), bb = C * Math.sin(hue);
  const l3 = (L + 0.3963377774 * a + 0.2158037573 * bb) ** 3, m3 = (L - 0.1055613458 * a - 0.0638541728 * bb) ** 3, s3 = (L - 0.0894841775 * a - 1.291485548 * bb) ** 3;
  return `#${[4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3, -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3, -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3]
    .map((v) => Math.min(1, Math.max(0, v))).map((v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))
    .map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
}

export const tint = (name, theme) => (icons[name] ? soften(icons[name].hex, theme) : theme.accent[GLYPH_ACCENTS[name]] ?? theme.ramp[4]);

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const n = (v) => Number(v.toFixed(2)).toString();

export function textWidth(text, size, weight = 400) {
  const widths = font[weight].widths;
  return [...String(text)].reduce((sum, ch) => sum + (widths[ch] ?? 0.62), 0) * size;
}

export function wrap(text, size, maxWidth, maxLines, weight = 400) {
  const lines = [''];
  for (const word of String(text).trim().split(/\s+/)) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (textWidth(next, size, weight) <= maxWidth) lines[lines.length - 1] = next;
    else lines.push(word);
  }
  const kept = lines.filter(Boolean).slice(0, maxLines);
  if (kept.length < lines.filter(Boolean).length) kept[kept.length - 1] += ' …';
  return kept.map((l) => clip(l, size, maxWidth, weight));
}

export function clip(text, size, maxWidth, weight = 400) {
  if (textWidth(text, size, weight) <= maxWidth) return text;
  let out = text.replace(/ …$/, '');
  while (out && textWidth(`${out}…`, size, weight) > maxWidth) out = out.slice(0, -1).trimEnd();
  return `${out}…`;
}

export function text(x, y, content, { size = 14, weight = 400, fill, anchor = 'start', spacing = 0, extra = '' } = {}) {
  return `<text${extra ? ` ${extra}` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''} x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(content)}</text>`;
}

export function icon(slug, x, y, size, fill) {
  const entry = icons[slug];
  return entry ? `<path transform="translate(${n(x)} ${n(y)}) scale(${n(size / 24)})" fill="${fill}" d="${entry.path}"/>` : '';
}

// Line drawings on a 24 by 24 grid.
export function glyph(name, x, y, size, color, width = 1.8) {
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${n(size / 24)})" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</g>`;
}

// Every card carries its own font, so it never waits for another server.
export function card({ width, height, title, theme, body, css = '', defs = '', frame = true, fonts = ['400', '600'] }) {
  const faces = fonts
    .map((w) => [w === 'caps' ? '600' : w, font[w]])
    .map(([w, f]) => `@font-face{font-family:P;font-weight:${w};src:url(data:font/woff2;base64,${f.data}) format("woff2")}`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${faces}text{font-family:P,-apple-system,"Segoe UI",sans-serif}${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs>${defs}</defs>
${frame ? `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="12" fill="${theme.surface}" stroke="${theme.border}"/>` : ''}
${body}
</svg>
`;
}

// Smooth line through points, with no overshoot below the baseline.
export function smooth(points) {
  let d = `M${n(points[0][0])} ${n(points[0][1])}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i], mid = (x0 + x1) / 2;
    d += `C${n(mid)} ${n(y0)} ${n(mid)} ${n(y1)} ${n(x1)} ${n(y1)}`;
  }
  return d;
}
