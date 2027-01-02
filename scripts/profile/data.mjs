// Reads everything the cards need from GitHub's own API. Public repositories only.
const ENDPOINT = 'https://api.github.com/graphql';

const ACTIVITY_QUERY = `query($login: String!) {
  user(login: $login) {
    createdAt
    followers { totalCount }
    contributionsCollection {
      contributionYears
      contributionCalendar { weeks { contributionDays { date contributionLevel } } }
    }
  }
}`;

const PROFILE_QUERY = `query($login: String!) {
  user(login: $login) {
    pullRequests { totalCount }
    issues { totalCount }
    repositoriesContributedTo(contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY], includeUserRepositories: true) { totalCount }
    publicRepositories: repositories(privacy: PUBLIC, ownerAffiliations: OWNER) { totalCount }
    repositories(first: 100, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false,
                 orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes {
        name description url isPrivate isArchived isFork stargazerCount pushedAt createdAt
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
        repositoryTopics(first: 10) { nodes { topic { name } } }
        defaultBranchRef { target { ... on Commit {
          history(first: 100) { totalCount nodes { authoredDate author { name } } }
        } } }
      }
    }
  }
}`;

const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];

async function graphql(token, query, variables, { attempts = 4, timeout = 30_000 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) throw new Error(`GitHub API answered ${response.status}`);
      const body = await response.json();
      if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join('; '));
      return body.data;
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise((done) => setTimeout(done, attempt * 3000));
    }
  }
  throw lastError;
}

// Followers, contributions and streaks. The live images on Vercel need only these.
export async function fetchActivity(login, token, timeZone = 'UTC', limits) {
  const { user } = await graphql(token, ACTIVITY_QUERY, { login }, limits);
  if (!user) throw new Error(`User ${login} was not found`);

  // The owner's own date: a commit after midnight in Cairo already belongs to the new day there, before UTC gets to it.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const years = [...new Set([Number(today.slice(0, 4)), ...user.contributionsCollection.contributionYears])];
  const yearQuery = `query($login: String!) { user(login: $login) { ${years
    .map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") {
      totalCommitContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } }`)
    .join('\n')} } }`;
  const history = (await graphql(token, yearQuery, { login }, limits)).user;
  const known = Object.values(history)
    .flatMap((y) => y.contributionCalendar.weeks.flatMap((w) => w.contributionDays))
    .filter((d) => d.date <= today)
    .map((d) => ({ date: d.date, count: d.contributionCount }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const allDays = everyDay(known, today);

  const weeks = lastYear(allDays, today, user.contributionsCollection.contributionCalendar);

  return {
    createdAt: user.createdAt,
    followers: user.followers.totalCount,
    commits: Object.values(history).reduce((n, y) => n + y.totalCommitContributions, 0),
    contributionsLastYear: weeks.flat().reduce((sum, d) => sum + d.count, 0),
    contributionsAllTime: Object.values(history).reduce((n, y) => n + y.contributionCalendar.totalContributions, 0),
    weeks,
    longestStreak: longestStreak(allDays),
    currentStreak: currentStreak(allDays, today),
  };
}

export async function fetchProfile(login, token, timeZone) {
  const activity = await fetchActivity(login, token, timeZone);
  const { user } = await graphql(token, PROFILE_QUERY, { login });
  const repos = user.repositories.nodes
    .filter((r) => !r.isPrivate && !r.isFork)
    .map((r) => {
      const log = r.defaultBranchRef?.target?.history;
      return {
        name: r.name,
        description: r.description,
        url: r.url,
        archived: r.isArchived,
        stars: r.stargazerCount,
        pushedAt: r.pushedAt,
        createdAt: r.createdAt,
        languages: Object.fromEntries(r.languages.edges.map((e) => [e.node.name, e.size])),
        colors: Object.fromEntries(r.languages.edges.map((e) => [e.node.name, e.node.color])),
        topics: r.repositoryTopics.nodes.map((n) => n.topic.name),
        commitCount: log?.totalCount ?? 0,
        commits: (log?.nodes ?? []).filter((c) => !/\[bot\]/.test(c.author?.name ?? '')).map((c) => c.authoredDate),
      };
    });

  return {
    ...activity,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    contributedTo: user.repositoriesContributedTo.totalCount,
    publicRepos: user.publicRepositories.totalCount,
    repos,
  };
}

// One entry for each date up to today, so a day that GitHub leaves out still counts as a day without work.
function everyDay(known, today) {
  const counts = new Map(known.map((d) => [d.date, d.count])), days = [];
  for (let t = Date.parse(known[0]?.date ?? today); t <= Date.parse(today); t += 864e5) {
    const date = new Date(t).toISOString().slice(0, 10);
    days.push({ date, count: counts.get(date) ?? 0 });
  }
  return days;
}

// 53 weeks from Sunday to today, like the graph on the profile page. Shades come from GitHub where it has them.
export function lastYear(allDays, today, calendar) {
  const counts = new Map(allDays.map((d) => [d.date, d.count]));
  const levels = new Map(calendar.weeks.flatMap((w) => w.contributionDays).map((d) => [d.date, LEVELS.indexOf(d.contributionLevel)]));
  const end = new Date(`${today}T00:00:00Z`), total = 52 * 7 + end.getUTCDay() + 1;
  const days = Array.from({ length: total }, (_, i) => {
    const day = new Date(end.getTime() - (total - 1 - i) * 864e5), date = day.toISOString().slice(0, 10);
    return { date, weekday: day.getUTCDay(), count: counts.get(date) ?? 0 };
  });
  const peak = Math.max(1, ...days.map((d) => d.count));
  const weeks = [];
  for (const day of days) {
    if (day.weekday === 0) weeks.push([]);
    weeks.at(-1).push({ ...day, level: day.count ? levels.get(day.date) || Math.ceil((day.count / peak) * 4) : 0 });
  }
  return weeks;
}

const EMPTY = { length: 0, start: '', end: '' };
const grow = (run, date) => (run.length ? { ...run, length: run.length + 1, end: date } : { length: 1, start: date, end: date });

export function longestStreak(days) {
  let best = EMPTY, run = EMPTY;
  for (const day of days) {
    run = day.count > 0 ? grow(run, day.date) : EMPTY;
    if (run.length > best.length) best = run;
  }
  return best;
}

// Today still counts as open: a day with nothing yet does not break the streak.
export function currentStreak(days, today) {
  const list = days.at(-1)?.date === today && days.at(-1).count === 0 ? days.slice(0, -1) : days;
  return list.reduce((run, day) => (day.count > 0 ? grow(run, day.date) : EMPTY), EMPTY);
}
