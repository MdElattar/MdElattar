import { card, clip, glyph, icon, icons, n, smooth, soften, text, textWidth, tint, wrap } from './svg.mjs';

export const FULL = 824;
export const HALF = 410;
const PAD = 24;
const number = new Intl.NumberFormat('en-US');
const plural = (count, one, many = `${one}s`) => `${number.format(count)} ${count === 1 ? one : many}`;

// Three slow waves hang from the top edge (header) or rise from the bottom (footer).
function waves(theme, { height, flip, depth }) {
  const layers = [[0.3, 0, 19, 412], [0.34, -10, 15, 824], [1, -24, 24, 412]];
  let css = '', body = '';
  layers.forEach(([opacity, lift, seconds, length], i) => {
    const y = height - depth + lift, swing = depth * 0.52, half = length / 2;
    let d = `M${-length} -4V${n(y)}`;
    for (let x = -length; x < FULL + length; x += length) {
      d += `C${x + half / 2} ${n(y - swing)} ${x + half / 2} ${n(y - swing)} ${x + half} ${n(y)}S${x + length - half / 2} ${n(y + swing)} ${x + length} ${n(y)}`;
    }
    d += `V-4Z`;
    css += `.w${i}{animation:w${i} ${seconds}s linear infinite}@keyframes w${i}{to{transform:translateX(${i % 2 ? '-' : ''}${length}px)}}`;
    body += `<path class="w${i}" d="${d}" fill="${[theme.accent.teal, theme.accent.blue, 'url(#sea)'][i]}" fill-opacity="${opacity}"/>`;
  });
  return {
    css,
    defs: `<linearGradient id="sea" gradientUnits="userSpaceOnUse" x1="0" x2="${FULL}" y1="0" y2="0"><stop stop-color="${theme.ramp[0]}"/><stop offset=".5" stop-color="${theme.wave}"/><stop offset="1" stop-color="${theme.crest}"/></linearGradient>` +
      `<clipPath id="edge"><rect width="${FULL}" height="${height}" rx="12"/></clipPath>`,
    body: `<g clip-path="url(#edge)"${flip ? ` transform="matrix(1 0 0 -1 0 ${height})"` : ''}>${body}</g>`,
  };
}

export function header(theme, { config }) {
  const height = 236, art = waves(theme, { height, depth: 46 });
  return card({
    width: FULL, height, theme, frame: false, title: `${config.name}. ${config.role}. ${config.tagline}.`,
    defs: art.defs + `<linearGradient id="shine" gradientUnits="userSpaceOnUse" x1="-300" x2="0" y1="0" y2="0"><stop stop-color="${theme.text}"/><stop offset=".5" stop-color="${theme.shine}"/><stop offset="1" stop-color="${theme.text}"/><animateTransform attributeName="gradientTransform" type="translate" values="0 0;1150 0;1150 0" keyTimes="0;.45;1" dur="7s" repeatCount="indefinite"/></linearGradient>`,
    css: art.css,
    body: art.body +
      text(FULL / 2, 104, config.name.toUpperCase(), { size: 46, weight: 600, fill: 'url(#shine)', anchor: 'middle', spacing: 1 }) +
      text(FULL / 2, 140, `${config.role}  |  ${config.tagline}`, { size: 18, fill: theme.ramp[4], anchor: 'middle' }),
  });
}

export function footer(theme) {
  const height = 120, art = waves(theme, { height, flip: true, depth: 52 });
  return card({ width: FULL, height, theme, frame: false, fonts: [], title: 'Footer wave', defs: art.defs, css: art.css, body: art.body });
}

// Two-part badge: a label on the left and its value on the right.
export function badge(theme, { label, value = '', mark }) {
  const size = 12.5, spacing = 0.9, height = 34;
  const measure = (t) => textWidth(t, size, 600) + t.length * spacing;
  label = label.toUpperCase(); value = value.toUpperCase();
  const first = Math.ceil(measure(label)) + 45, second = value ? Math.ceil(measure(value)) + 25 : 0, width = first + second;
  const color = tint(mark, theme);
  const drawing = icons[mark] ? icon(mark, 12, 9.5, 15, color) : glyph(mark, 11.5, 9, 16, color, 2);
  return card({
    width, height, theme, frame: false, fonts: ['caps'], title: value ? `${label}: ${value}` : label,
    defs: `<clipPath id="r"><rect width="${width}" height="${height}" rx="8"/></clipPath>`,
    body: `<g clip-path="url(#r)"><rect width="${width}" height="${height}" fill="${theme.surface}"/>` +
      (value ? `<rect x="${first}" width="${second}" height="${height}" fill="${color}" fill-opacity=".2"/>` : '') + '</g>' +
      `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="7.5" fill="none" stroke="${theme.border}"/>` + drawing +
      text(33, 21.6, label, { size, weight: 600, fill: value ? theme.muted : theme.text, spacing }) +
      (value ? text(first + 12, 21.6, value, { size, weight: 600, fill: theme.text, spacing }) : ''),
  });
}

export function mark(theme, name, { size = 24, motion = '' } = {}) {
  const css = {
    flicker: 'g{transform-origin:50% 90%;animation:m 1.4s ease-in-out infinite alternate}@keyframes m{from{transform:scale(.92,.86)}to{transform:scale(1,1)}}',
    drip: 'g{animation:m 1.8s ease-in-out infinite alternate}@keyframes m{from{transform:translateY(-1.5px)}to{transform:translateY(1.5px)}}',
    wave: 'g{transform-origin:60% 90%;animation:m .7s ease-in-out infinite alternate}@keyframes m{from{transform:rotate(-12deg)}to{transform:rotate(12deg)}}',
  }[motion] ?? '';
  return card({ width: size, height: size, theme, frame: false, fonts: [], css, title: name, body: `<g>${motion ? glyph(name, 4, 4, size - 8, tint(name, theme), 2) : glyph(name, 1, 1, size - 2, tint(name, theme), 1.9)}</g>` });
}

export function ghost(theme) {
  const body = 'M14 118V62a46 46 0 0 1 92 0v56l-15.3-13-15.4 13L60 105l-15.3 13-15.4-13Z';
  return card({
    width: 120, height: 140, theme, frame: false, fonts: [], title: 'Floating ghost',
    defs: `<linearGradient id="b" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${theme.ramp[4]}"/><stop offset="1" stop-color="${theme.accent.blue}"/></linearGradient>`,
    css: '.f{animation:f 1.9s ease-in-out infinite alternate}.s{transform-origin:60px 134px;animation:s 1.9s ease-in-out infinite alternate}.e{animation:e 6s ease-in-out infinite}.k{transform-origin:60px 62px;animation:k 4.2s step-end infinite}@keyframes f{from{transform:translateY(-5px)}to{transform:translateY(5px)}}@keyframes s{from{transform:scaleX(.7)}to{transform:scaleX(1)}}@keyframes e{0%,30%{transform:translateX(-4px)}45%,80%{transform:translateX(5px)}100%{transform:translateX(-4px)}}@keyframes k{0%{transform:none}95%{transform:scaleY(.12)}98%{transform:none}}',
    body: `<ellipse class="s" cx="60" cy="134" rx="30" ry="3.5" fill="${theme.ramp[1]}" fill-opacity=".6"/><g class="f"><path d="${body}" fill="url(#b)"/><g class="e"><g class="k"><ellipse cx="45" cy="62" rx="7" ry="9" fill="${theme.surface}"/><ellipse cx="77" cy="62" rx="7" ry="9" fill="${theme.surface}"/></g></g></g>`,
  });
}

// One technology. A soft glint crosses each tile in turn.
export function tile(theme, { slug, order }) {
  const size = 54;
  return card({
    width: size, height: size, theme, fonts: [], title: icons[slug].name,
    defs: `<linearGradient id="g"><stop stop-color="${theme.shine}" stop-opacity="0"/><stop offset=".5" stop-color="${theme.shine}" stop-opacity=".2"/><stop offset="1" stop-color="${theme.shine}" stop-opacity="0"/></linearGradient><clipPath id="r"><rect x="1" y="1" width="52" height="52" rx="11"/></clipPath>`,
    css: `.g{transform:translateX(-60px) skewX(-18deg);animation:g 9s ${n(order * 0.16)}s ease-in-out infinite}@keyframes g{0%{transform:translateX(-60px) skewX(-18deg)}14%,100%{transform:translateX(90px) skewX(-18deg)}}`,
    body: icon(slug, 14, 14, 26, tint(slug, theme)) + `<g clip-path="url(#r)"><rect class="g" width="34" height="54" fill="url(#g)"/></g>`,
  });
}

const LANGUAGE_ICONS = {
  TypeScript: 'typescript', JavaScript: 'javascript', Python: 'python', HTML: 'html5', CSS: 'css', PHP: 'php', Dart: 'dart',
};

// Projects without a hand-written entry fall back to what the repository itself says.
export function describe(repo, config) {
  const own = config.projects[repo.name] ?? {};
  const bySlug = (value) => {
    const key = value.toLowerCase().replace(/[^a-z0-9]/g, '');
    return Object.keys(icons).find((s) => s === key || icons[s].name.toLowerCase().replace(/[^a-z0-9]/g, '') === key);
  };
  const guessed = [...repo.topics.map(bySlug), ...Object.keys(repo.languages).map((l) => LANGUAGE_ICONS[l])].filter(Boolean);
  const languages = Object.keys(repo.languages).slice(0, 3);
  return {
    title: own.title ?? repo.name.replace(/[-_]+/g, ' '),
    description: own.description ?? repo.description ??
      (languages.length ? `Built with ${languages.join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : 'New project.'),
    stack: (own.stack ?? [...new Set(guessed)]).slice(0, 6),
  };
}

const languageColor = (theme, colors, name) => (colors?.[name] ? soften(colors[name], theme) : theme.ramp[3]);

// A wide card fills the whole row when the last project has no neighbour.
export function project(theme, { config, repo, wide = false }) {
  const width = wide ? FULL : HALF, height = wide ? 212 : 236, inner = width - PAD * 2;
  const { title, description, stack } = describe(repo, config);
  const times = repo.commits.map((c) => Date.parse(c)).sort((a, b) => a - b);
  const slots = wide ? 62 : 30, bins = Array(slots).fill(0);
  const span = Math.max(1, (times.at(-1) ?? 0) - (times[0] ?? 0));
  for (const t of times) bins[Math.min(slots - 1, Math.floor(((t - times[0]) / span) * slots))]++;
  const language = Object.keys(repo.languages)[0];
  const color = languageColor(theme, repo.colors, language);
  const top = Math.max(1, ...bins), pitch = inner / slots;
  const bars = bins.map((b, i) => {
    const h = b ? 5 + Math.sqrt(b / top) * 25 : 2;
    return `<rect x="${n(PAD + i * pitch)}" y="${n(54 - h)}" width="${n(pitch - 4)}" height="${n(h)}" rx="1.5" fill="${b ? color : theme.ramp[1]}" fill-opacity="${b ? n(0.55 + 0.45 * (b / top)) : 1}"/>`;
  }).join('');
  const arabic = /[\u0600-\u06ff]/.test(description);
  const lines = wrap(description, wide ? 17 : 14.5, inner, wide ? 2 : 3);
  const line = (i) => (wide ? 126 + i * 25 : 118 + i * 21);
  const updated = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: config.timeZone }).format(new Date(repo.pushedAt));
  const facts = [repo.stars ? plural(repo.stars, 'star') : '', updated].filter(Boolean).join('  ·  ');
  return card({
    width, height, theme, title: `${title}. ${description}`,
    body: bars +
      text(PAD, wide ? 96 : 92, clip(title, wide ? 24 : 20, inner, 600), { size: wide ? 24 : 20, weight: 600, fill: theme.text }) +
      lines.map((l, i) => arabic
        ? `<text direction="rtl" x="${width - PAD}" y="${line(i)}" font-size="${wide ? 17 : 14.5}" fill="${theme.muted}">${l.replace(/[&<>]/g, '')}</text>`
        : text(PAD, line(i), l, { size: wide ? 17 : 14.5, fill: theme.muted })).join('') +
      stack.map((s, i) => (wide ? icon(s, PAD + i * 34, 163, 23, tint(s, theme)) : icon(s, PAD + i * 27, 193, 18, tint(s, theme)))).join('') +
      text(width - PAD, height - 29, facts, { size: wide ? 15 : 13, fill: theme.faint, anchor: 'end' }),
  });
}

export function stats(theme, { items }) {
  const width = HALF, height = 216;
  return card({
    width, height, theme, title: `Stats: ${items.map(([, label, value]) => `${label} ${value}`).join(', ')}`,
    body: text(PAD, 40, 'Stats', { size: 17, weight: 600, fill: theme.text }) +
      items.map(([mark, label, value], i) => {
        const y = 72 + i * 28.5;
        return glyph(mark, PAD, y - 14, 17, tint(mark, theme)) + text(PAD + 29, y, label, { size: 15, fill: theme.muted }) +
          text(PAD + 200, y, number.format(value), { size: 15.5, weight: 600, fill: theme.text, anchor: 'end' });
      }).join('') +
      `<circle cx="312" cy="116" r="50" fill="${theme.ramp[0]}"/>` + icon('github', 277, 81, 70, theme.ramp[3]),
  });
}

export function donut(theme, { title, totals, colors }) {
  const width = HALF, height = 216, cx = 312, cy = 116, r = 46, round = 2 * Math.PI * r;
  const sum = Object.values(totals).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(totals).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([name, v]) => [name, v / sum]);
  const shown = sorted.length > 5 ? [...sorted.slice(0, 4), ['Other', sorted.slice(4).reduce((a, [, v]) => a + v, 0)]] : sorted;
  const shades = shown.map(([name]) => languageColor(theme, colors, name));
  const percent = (v) => (v < 0.01 ? '<1%' : `${Math.round(v * 100)}%`);
  let start = 0;
  const ring = shown.map(([, share], i) => {
    const gap = shown.length > 1 ? Math.min(3, share * round * 0.4) : 0;
    const arc = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${shades[i]}" stroke-width="20" stroke-dasharray="${n(share * round - gap)} ${n(round)}" stroke-dashoffset="${n(-start * round)}" transform="rotate(-90 ${cx} ${cy})"/>`;
    start += share;
    return arc;
  }).join('');
  return card({
    width, height, theme, title: `${title}: ${shown.map(([l, v]) => `${l} ${percent(v)}`).join(', ')}`,
    body: text(PAD, 40, title, { size: 17, weight: 600, fill: theme.text }) + ring +
      shown.map(([name, share], i) => {
        const y = 78 + i * 28;
        return `<rect x="${PAD}" y="${y - 11.5}" width="13" height="13" rx="3.5" fill="${shades[i]}"/>` +
          text(PAD + 24, y, clip(name, 15, 110), { size: 15, fill: theme.muted }) +
          text(PAD + 190, y, percent(share), { size: 15, weight: 600, fill: theme.text, anchor: 'end' });
      }).join(''),
  });
}

export function streak(theme, { total, since, current, longest }) {
  const height = 206, column = FULL / 3, r = 45;
  const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const range = (s) => (s.length ? (s.length === 1 ? day.format(new Date(s.start)) : `${day.format(new Date(s.start))} - ${day.format(new Date(s.end))}`) : 'Starts with the next commit');
  const full = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const side = (x, value, label, note) =>
    text(x, 92, number.format(value), { size: 36, weight: 600, fill: theme.text, anchor: 'middle' }) +
    text(x, 126, label, { size: 15.5, fill: theme.muted, anchor: 'middle' }) + text(x, 152, note, { size: 13.5, fill: theme.faint, anchor: 'middle' });
  const share = longest.length ? Math.min(1, current.length / longest.length) : 0, round = 2 * Math.PI * r, x = FULL / 2;
  return card({
    width: FULL, height, theme, title: `${total} total contributions. Current streak ${current.length} days. Longest streak ${longest.length} days.`,
    css: '.fl{transform-origin:412px 38px;animation:fl 1.3s ease-in-out infinite alternate}@keyframes fl{from{transform:scale(.93,.88)}to{transform:none}}',
    body: `<path d="M${n(column)} 40V166M${n(column * 2)} 40V166" stroke="${theme.border}"/>` +
      side(column / 2, total, 'Total Contributions', `Since ${full.format(new Date(since))}`) +
      `<circle cx="${x}" cy="82" r="${r}" fill="none" stroke="${theme.ramp[1]}" stroke-width="5"/>` +
      (share ? `<circle cx="${x}" cy="82" r="${r}" fill="none" stroke="${theme.accent.amber}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${n(share * round)} ${n(round)}" transform="rotate(-90 ${x} 82)"/>` : '') +
      `<circle cx="${x}" cy="37" r="17" fill="${theme.surface}"/><g class="fl">${glyph('flame', x - 13, 21, 26, theme.accent.orange, 1.9)}</g>` +
      text(x, 94, number.format(current.length), { size: 34, weight: 600, fill: theme.text, anchor: 'middle' }) +
      text(x, 153, 'Current Streak', { size: 15.5, weight: 600, fill: theme.text, anchor: 'middle' }) +
      text(x, 178, range(current), { size: 13.5, fill: theme.faint, anchor: 'middle' }) +
      side(FULL - column / 2, longest.length, 'Longest Streak', range(longest)),
  });
}

// Shared drawing for the two contribution charts.
function area(theme, { color, values, left, right, roof, base, ticks }) {
  const peak = Math.max(4, ...values);
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => peak / s <= ticks) ?? Math.ceil(peak / ticks);
  const max = Math.ceil(peak / step) * step;
  const X = (i) => left + (i / Math.max(1, values.length - 1)) * (right - left);
  const Y = (v) => base - (v / max) * (base - roof);
  let grid = '';
  for (let v = 0; v <= max; v += step) {
    grid += `<path d="M${n(left)} ${n(Y(v))}H${n(right)}" stroke="${theme.line}"/>` + text(left - 12, Y(v) + 4.5, v, { size: 13, fill: theme.faint, anchor: 'end' });
  }
  const d = smooth(values.map((v, i) => [X(i), Y(v)]));
  return {
    X, Y, max,
    defs: `<linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".4"/><stop offset="1" stop-color="${color}" stop-opacity=".03"/></linearGradient>`,
    body: grid + `<path d="${d}L${n(right)} ${base}L${n(left)} ${base}Z" fill="url(#fill)"/><path class="draw" pathLength="1" d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`,
    css: '.draw{stroke-dasharray:1;animation:draw 2s ease-out backwards}@keyframes draw{from{stroke-dashoffset:1}}',
  };
}

export function month(theme, { days }) {
  const height = 280, base = 226, last = days.slice(-31);
  const values = last.map((d) => d.count);
  const plot = area(theme, { color: theme.accent.blue, values, left: 58, right: FULL - 30, roof: 78, base, ticks: 4 });
  const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const every = 5;
  return card({
    width: FULL, height, theme, defs: plot.defs, css: plot.css, title: `Contributions in the last ${last.length} days`,
    body: text(PAD, 40, 'Contribution graph', { size: 17, weight: 600, fill: theme.text }) +
      text(FULL - PAD, 40, `Last ${last.length} days`, { size: 14, fill: theme.muted, anchor: 'end' }) + plot.body +
      last.map((d, i) => `<circle cx="${n(plot.X(i))}" cy="${n(plot.Y(d.count))}" r="3.2" fill="${theme.strong}" stroke="${theme.surface}" stroke-width="1.5"/>`).join('') +
      last.map((d, i) => ((last.length - 1 - i) % every ? '' : text(plot.X(i), 254, day.format(new Date(d.date)), { size: 13, fill: theme.faint, anchor: 'middle' }))).join(''),
  });
}

export function details(theme, { config, weeks, facts }) {
  const height = 224, base = 172, left = 440, right = FULL - 30;
  const plot = area(theme, { color: theme.accent.green, values: weeks.map((w) => w.reduce((sum, d) => sum + d.count, 0)), left, right, roof: 72, base, ticks: 3 });
  const name = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  let months = '', seen = '', last = -99;
  weeks.forEach((w, i) => {
    const label = name.format(new Date(w[0].date));
    if (label !== seen && i - last >= 8 && plot.X(i) < right - 10) { months += text(plot.X(i), 198, label, { size: 13, fill: theme.faint }); last = i; }
    seen = label;
  });
  return card({
    width: FULL, height, theme, defs: plot.defs, css: plot.css, title: `${config.login} (${config.name}). ${facts.map(([, t]) => t).join('. ')}`,
    body: text(PAD, 42, config.name, { size: 21, weight: 600, fill: theme.text }) +
      text(PAD + textWidth(config.name, 21, 600) + 10, 42, config.login, { size: 15, fill: theme.faint }) +
      facts.map(([mark, label], i) => glyph(mark, PAD, 68 + i * 34, 19, tint(mark, theme)) + text(PAD + 32, 83 + i * 34, label, { size: 15.5, fill: theme.muted })).join('') +
      text(right, 42, 'Contributions per week', { size: 14, fill: theme.muted, anchor: 'end' }) + plot.body + months,
  });
}

export function rhythm(theme, { repos, timeZone }) {
  const width = HALF, height = 216, inner = width - PAD * 2, base = 164;
  const format = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone });
  const hours = Array(24).fill(0);
  for (const r of repos) for (const c of r.commits) hours[Number(format.format(new Date(c)))]++;
  const top = Math.max(1, ...hours), pitch = inner / 24;
  const name = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
  return card({
    width, height, theme, title: `Commits by hour of the day. Busiest at ${name(hours.indexOf(top))}.`,
    body: text(PAD, 40, 'Commits by hour', { size: 17, weight: 600, fill: theme.text }) +
      text(width - PAD, 40, `Busiest at ${name(hours.indexOf(top))}`, { size: 14, fill: theme.muted, anchor: 'end' }) +
      hours.map((v, i) => {
        const h = v ? 5 + (v / top) * 88 : 2;
        return `<rect x="${n(PAD + i * pitch)}" y="${n(base - h)}" width="${n(pitch - 4)}" height="${n(h)}" rx="2" fill="${v === top ? theme.accent.amber : v ? theme.accent.teal : theme.ramp[1]}" fill-opacity="${v && v !== top ? '.62' : 1}"/>`;
      }).join('') +
      [0, 6, 12, 18].map((h) => text(PAD + h * pitch, 188, name(h), { size: 13, fill: theme.faint })).join(''),
  });
}
