// Draws the three fast-moving images when someone opens the profile. Runs on Vercel.
// When GitHub does not answer in time, it sends the last image that the "Profile cards" workflow published.
import { readFileSync } from 'node:fs';
import * as cards from '../scripts/profile/cards.mjs';
import { fetchActivity } from '../scripts/profile/data.mjs';
import { themes } from '../scripts/profile/svg.mjs';

const config = JSON.parse(readFileSync(new URL('../profile.config.json', import.meta.url), 'utf8'));
const published = `https://raw.githubusercontent.com/${config.login}/${config.login}/output`;
const number = new Intl.NumberFormat('en-US');

const draw = {
  'badge-followers': (t, d) => cards.badge(t, { mark: 'users', label: 'Followers', value: number.format(d.followers) }),
  'badge-contributions': (t, d) => cards.badge(t, { mark: 'activity', label: 'Contributions', value: number.format(d.contributionsLastYear) }),
  streak: (t, d) => cards.streak(t, { total: d.contributionsAllTime, since: d.createdAt, current: d.currentStreak, longest: d.longestStreak }),
};

export async function render(name, theme, token = process.env.GH_READ_TOKEN) {
  try {
    if (!token) throw new Error('GH_READ_TOKEN is missing');
    const data = await fetchActivity(config.login, token, config.timeZone, { attempts: 1, timeout: 1800 });
    return { svg: draw[name](themes[theme], data), source: 'live' };
  } catch (error) {
    console.error(`${name}: ${error.message}`);
    const saved = await fetch(`${published}/${name}-${theme}.svg`, { signal: AbortSignal.timeout(3000) });
    if (!saved.ok) throw new Error(`The published image answered ${saved.status}`);
    return { svg: await saved.text(), source: 'published' };
  }
}

export default async function handler(request, response) {
  const { name, theme } = request.query;
  if (!Object.hasOwn(draw, name) || !Object.hasOwn(themes, theme)) return response.status(404).send('Not found');
  try {
    const { svg, source } = await render(name, theme);
    response.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    response.setHeader('X-Card-Source', source);
    // GitHub's image proxy must ask again on each visit. Vercel answers from its own copy for 20 seconds.
    response.setHeader('Cache-Control', 'no-cache');
    response.setHeader('Vercel-CDN-Cache-Control', 'max-age=20');
    return response.status(200).send(svg);
  } catch (error) {
    console.error(`${name}: ${error.message}`);
    response.setHeader('Cache-Control', 'no-store');
    return response.status(502).send('Try again in a moment');
  }
}
