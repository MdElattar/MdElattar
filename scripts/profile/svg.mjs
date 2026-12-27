import { readFileSync } from 'node:fs';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const font = read('./font.json');
export const icons = read('./icons.json');
export const glyphs = read('./glyphs.json');

export const themes = {
  dark: {
    surface: '#25282d', border: '#393d44', line: '#31353b', text: '#e8eaed', muted: '#a3a8b1', faint: '#7f858f',
    ramp: ['#32363d', '#565c66', '#747b87', '#a0a6b1', '#d3d7dd'], strong: '#eceef1', wave: '#454a53', shine: '#ffffff',
  },
  light: {
    surface: '#f1f2f4', border: '#d9dce1', line: '#e2e4e8', text: '#24272c', muted: '#5b616b', faint: '#6f7580',
    ramp: ['#e0e3e7', '#bcc1c9', '#959ba6', '#69707b', '#3d424b'], strong: '#2d3138', wave: '#c9cdd4', shine: '#8b919c',
  },
};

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
