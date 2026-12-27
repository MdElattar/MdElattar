// Reads everything the cards need from GitHub's own API. Public repositories only.
const ENDPOINT = 'https://api.github.com/graphql';

const PROFILE_QUERY = `query($login: String!) {
  user(login: $login) {
    createdAt
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    repositoriesContributedTo(contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY], includeUserRepositories: true) { totalCount }
    contributionsCollection {
      contributionYears
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date weekday contributionCount contributionLevel } }
      }
    }
    repositories(first: 100, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false,
                 orderBy: { field: PUSHED_AT, direction: DESC }) {
      totalCount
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

async function graphql(token, query, variables) {
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) throw new Error(`GitHub API answered ${response.status}`);
      const body = await response.json();
      if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join('; '));
      return body.data;
    } catch (error) {
      lastError = error;
      if (attempt < 4) await new Promise((done) => setTimeout(done, attempt * 3000));
    }
  }
  throw lastError;
}

export async function fetchProfile(login, token) {
  const { user } = await graphql(token, PROFILE_QUERY, { login });
  if (!user) throw new Error(`User ${login} was not found`);

  const years = user.contributionsCollection.contributionYears;
  const yearQuery = `query($login: String!) { user(login: $login) { ${years
    .map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") {
      totalCommitContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } }`)
    .join('\n')} } }`;
  const history = years.length ? (await graphql(token, yearQuery, { login })).user : {};
  const today = new Date().toISOString().slice(0, 10);
  const allDays = Object.values(history)
    .flatMap((y) => y.contributionCalendar.weeks.flatMap((w) => w.contributionDays))
    .filter((d) => d.date <= today)
    .map((d) => ({ date: d.date, count: d.contributionCount }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const calendar = user.contributionsCollection.contributionCalendar;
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
    createdAt: user.createdAt,
    commits: Object.values(history).reduce((n, y) => n + y.totalCommitContributions, 0),
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    contributedTo: user.repositoriesContributedTo.totalCount,
    followers: user.followers.totalCount,
    publicRepos: user.repositories.totalCount,
    contributionsLastYear: calendar.totalContributions,
    contributionsAllTime: Object.values(history).reduce((n, y) => n + y.contributionCalendar.totalContributions, 0),
    weeks: calendar.weeks.map((w) =>
      w.contributionDays.map((d) => ({
        date: d.date, weekday: d.weekday, count: d.contributionCount, level: LEVELS.indexOf(d.contributionLevel),
      }))),
    longestStreak: longestStreak(allDays),
    currentStreak: currentStreak(allDays, today),
    repos,
  };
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
