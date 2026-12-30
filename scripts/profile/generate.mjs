// Usage: GITHUB_TOKEN=... node scripts/profile/generate.mjs [output folder] [saved data file]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as cards from './cards.mjs';
import { fetchProfile } from './data.mjs';
import { pacman } from './pacman.mjs';
import { icons, themes } from './svg.mjs';

const root = new URL('../../', import.meta.url);
const config = JSON.parse(readFileSync(new URL('profile.config.json', root), 'utf8'));
const [out = 'dist', saved] = process.argv.slice(2);

const token = process.env.GITHUB_TOKEN;
if (!saved && !token) throw new Error('GITHUB_TOKEN is missing');
const data = saved ? JSON.parse(readFileSync(saved, 'utf8')) : await fetchProfile(config.login, token, config.timeZone);

const days = data.weeks.flat();
const featured = data.repos.filter((r) => !r.archived && !config.hide.includes(r.name)).slice(0, config.maxProjects);
const isWide = (repo) => featured.length % 2 === 1 && repo === featured.at(-1);
const code = data.repos.filter((r) => !config.hide.includes(r.name));
const number = new Intl.NumberFormat('en-US');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const stars = data.repos.reduce((sum, r) => sum + r.stars, 0);

const count = (value, one) => `${number.format(value)} ${one}${value === 1 ? '' : 's'}`;
const byRepo = {}, byCommit = {};
for (const repo of code) {
  const main = Object.keys(repo.languages)[0]; // GitHub lists the largest language first
  if (!main) continue;
  byRepo[main] = (byRepo[main] ?? 0) + 1;
  byCommit[main] = (byCommit[main] ?? 0) + repo.commitCount;
}
const colors = Object.assign({}, ...code.map((r) => r.colors));
const years = Math.floor((Date.now() - Date.parse(data.createdAt)) / (365.25 * 864e5));

const badges = {
  followers: { mark: 'users', label: 'Followers', value: number.format(data.followers) },
  stars: { mark: 'star', label: 'Stars', value: number.format(stars) },
  contributions: { mark: 'activity', label: 'Contributions', value: number.format(data.contributionsLastYear) },
  status: { mark: 'target', label: 'Status', value: config.status },
  email: { mark: 'mail', label: 'Email' },
  linkedin: { mark: 'linkedin', label: 'LinkedIn' },
  portfolio: { mark: 'globe', label: 'Portfolio' },
  github: { mark: 'github', label: 'GitHub' },
  repositories: { mark: 'folder', label: 'View all repositories' },
  ...Object.fromEntries(config.highlights.map((h, i) => [`highlight-${i + 1}`, h])),
};
const stackSlugs = Object.values(config.stack).flatMap((group) => Object.keys(group));

const files = {
  header: (t) => cards.header(t, { config }),
  footer: (t) => cards.footer(t),
  ghost: (t) => cards.ghost(t),
  flame: (t) => cards.mark(t, 'flame', { size: 34, motion: 'flicker' }),
  drop: (t) => cards.mark(t, 'droplet', { size: 34, motion: 'drip' }),
  hand: (t) => cards.mark(t, 'hand', { size: 34, motion: 'wave' }),
  stats: (t) => cards.stats(t, { items: [
    ['star', 'Total stars', stars],
    ['git-commit-horizontal', 'Public commits', data.commits],
    ['git-pull-request', 'Total PRs', data.pullRequests],
    ['circle-dot', 'Total issues', data.issues],
    ['book-marked', 'Contributed to', data.contributedTo],
  ] }),
  rhythm: (t) => cards.rhythm(t, { repos: code, timeZone: config.timeZone }),
  'languages-repo': (t) => cards.donut(t, { title: 'Top languages by repo', totals: byRepo, colors }),
  'languages-commit': (t) => cards.donut(t, { title: 'Top languages by commit', totals: byCommit, colors }),
  streak: (t) => cards.streak(t, { total: data.contributionsAllTime, since: data.createdAt, current: data.currentStreak, longest: data.longestStreak }),
  month: (t) => cards.month(t, { days }),
  details: (t) => cards.details(t, { config, weeks: data.weeks, facts: [
    ['activity', `${count(data.contributionsLastYear, 'contribution')} in the past year`],
    ['folder', count(data.publicRepos, 'public repo')],
    ['clock', years < 1 ? 'Joined GitHub this year' : `Joined GitHub ${count(years, 'year')} ago`],
    ['map-pin', config.location],
  ] }),
  pacman: (t) => pacman(t, { weeks: data.weeks }),
};
for (const name of ['rocket', 'brain', 'target', 'zap', 'handshake', 'globe', 'server', 'wrench']) files[`mark-${name}`] = (t) => cards.mark(t, name);
for (const [name, badge] of Object.entries(badges)) files[`badge-${name}`] = (t) => cards.badge(t, badge);
stackSlugs.forEach((s, i) => { files[`tile-${s}`] = (t) => cards.tile(t, { slug: s, order: i }); });
for (const repo of featured) files[`project-${slug(repo.name)}`] = (t) => cards.project(t, { config, repo, wide: isWide(repo) });

// Render everything first, so a failure leaves the published images untouched.
const rendered = Object.entries(files).flatMap(([name, draw]) =>
  Object.entries(themes).map(([theme, colors]) => [`${name}-${theme}.svg`, draw(colors)]));
for (const [name, svg] of rendered) if (/NaN|undefined|Infinity/.test(svg.replace(/base64,[^)]*/g, ''))) throw new Error(`${name} has a bad value`);
mkdirSync(out, { recursive: true });
for (const [name, svg] of rendered) writeFileSync(join(out, name), svg);

// Keep the project links and the stack icons in the README in step with the data and the config.
const readmeFile = new URL('README.md', root);
const readme = readFileSync(readmeFile, 'utf8');
const base = `https://raw.githubusercontent.com/${config.login}/${config.login}/output`;
const picture = (name, alt, width) =>
  `<picture><source media="(prefers-color-scheme: light)" srcset="${base}/${name}-light.svg"><img src="${base}/${name}-dark.svg" width="${width}" alt="${alt.replace(/[<>"&]/g, '')}"></picture>`;
const fill = (page, marker, lines) => page.replace(
  new RegExp(`(<!-- ${marker}:start -->)[\\s\\S]*?(<!-- ${marker}:end -->)`), (_, open, close) => `${open}\n${lines.join('\n')}\n${close}`);

let updated = fill(readme, 'projects', featured.map((repo) =>
  `<a href="${repo.url}">${picture(`project-${slug(repo.name)}`, cards.describe(repo, config).title, isWide(repo) ? cards.FULL : cards.HALF)}</a>`));
for (const [group, links] of Object.entries(config.stack)) {
  updated = fill(updated, `stack-${group}`, Object.entries(links).map(([s, url]) => `<a href="${url}">${picture(`tile-${s}`, icons[s].name, 54)}</a>`));
}
if (updated !== readme) writeFileSync(readmeFile, updated);
console.log(`${rendered.length} images, ${featured.length} projects: ${featured.map((r) => r.name).join(', ')}`);
