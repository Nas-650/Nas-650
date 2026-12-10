// Live GitHub data for the hero stats, "Selected work" and "Lately".
// With GITHUB_TOKEN (set automatically in GitHub Actions) it uses GraphQL for the calendar and
// pinned repos; without one it uses the public REST API and the public contributions page.
// Successful fetches are cached in data/github.json, so a later offline build still has real numbers.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const UA = 'profile-readme-build';
const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

export async function loadGitHub({ username, placeholder, token, cachePath, warn }) {
  if (placeholder) return sampleData();
  try {
    const data = await fetchLive(username, token);
    mkdirSync(dirname(cachePath), { recursive: true });
    writeFileSync(cachePath, `${JSON.stringify(data, null, 1)}\n`);
    return data;
  } catch (err) {
    const cached = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : null;
    if (cached?.login?.toLowerCase() === username.toLowerCase()) {
      warn(`GitHub unreachable (${err.message}) — used cached data from ${cached.fetchedAt.slice(0, 10)}`);
      return { ...cached, fromCache: true };
    }
    warn(`GitHub unreachable (${err.message}) — graphics show SAMPLE numbers. Set GITHUB_TOKEN or let the GitHub Action build it.`);
    return sampleData();
  }
}

async function fetchLive(u, token) {
  const headers = { 'User-Agent': UA, Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const rest = async (path) => {
    const res = await fetch(`https://api.github.com${path}`, { headers });
    if (!res.ok) throw new Error(`${path} → HTTP ${res.status}`);
    return res.json();
  };
  const user = await rest(`/users/${u}`);
  const repos = await rest(`/users/${u}/repos?per_page=100&type=owner&sort=pushed`);
  const own = repos.filter((r) => !r.fork && !r.archived && r.name.toLowerCase() !== u.toLowerCase());

  let calendar = null, pinned = [];
  if (token) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: GRAPHQL, variables: { login: u } }),
    });
    const json = await res.json();
    const g = json.data?.user;
    if (g) {
      const days = g.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays)
        .map((d) => ({ date: d.date, level: LEVELS[d.contributionLevel] ?? 0 }));
      calendar = { total: g.contributionsCollection.contributionCalendar.totalContributions, weeks: toWeeks(days) };
      pinned = g.pinnedItems.nodes.map((r) => ({
        name: r.name, description: r.description ?? '', url: r.url, homepage: r.homepageUrl ?? '',
        stars: r.stargazerCount, language: r.primaryLanguage?.name ?? '', languageColor: r.primaryLanguage?.color ?? '',
      }));
    }
  }
  calendar ??= await scrapeCalendar(u);

  const counts = {};
  for (const r of own) if (r.language) counts[r.language] = (counts[r.language] ?? 0) + 1;
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const sum = ranked.reduce((a, [, n]) => a + n, 0) || 1;
  const languages = (ranked.length > 5 ? [...ranked.slice(0, 4), ['Other', ranked.slice(4).reduce((a, [, n]) => a + n, 0)]] : ranked)
    .map(([name, n]) => ({ name, share: n / sum }));

  const toCard = (r) => ({ name: r.name, description: r.description ?? '', url: r.html_url, homepage: r.homepage ?? '', stars: r.stargazers_count, language: r.language ?? '' });
  return {
    login: user.login,
    sample: false,
    createdAt: user.created_at,
    publicRepos: user.public_repos,
    followers: user.followers,
    stars: own.reduce((a, r) => a + r.stargazers_count, 0),
    languages,
    latest: own.slice(0, 4).map((r) => ({ name: r.name, url: r.html_url, pushedAt: r.pushed_at })),
    top: [...own].sort((a, b) => b.stargazers_count - a.stargazers_count || Boolean(b.description) - Boolean(a.description)).slice(0, 4).map(toCard),
    pinned,
    calendar,
    fetchedAt: new Date().toISOString(),
  };
}

const GRAPHQL = `query($login: String!) {
  user(login: $login) {
    contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionLevel } } } }
    pinnedItems(first: 4, types: REPOSITORY) { nodes { ... on Repository {
      name description url homepageUrl stargazerCount primaryLanguage { name color } } } }
  }
}`;

export async function scrapeCalendar(u) {
  const res = await fetch(`https://github.com/users/${u}/contributions`, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`contributions page → HTTP ${res.status}`);
  const html = await res.text();
  const days = [...html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)].map(([tag]) => ({
    date: /data-date="([^"]+)"/.exec(tag)[1],
    level: Number(/data-level="(\d)"/.exec(tag)?.[1] ?? 0),
  }));
  if (!days.length) throw new Error('contributions page had no calendar');
  const total = Number((/([\d,]+)\s+contributions?\s+in the last year/i.exec(html)?.[1] ?? '0').replace(/,/g, ''));
  return { total, weeks: toWeeks(days) };
}

/** Days → weeks (Sunday first), the way GitHub draws its calendar. Missing days are null. */
function toWeeks(days) {
  const weeks = [];
  let week = null;
  for (const d of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    const weekday = new Date(`${d.date}T00:00:00Z`).getUTCDay();
    if (!week || weekday === 0) { week = Array(7).fill(null); weeks.push(week); }
    week[weekday] = d.level;
  }
  return weeks;
}

/** Deterministic stand-in data, used until a real username is set (or GitHub is unreachable). */
export function sampleData() {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const today = new Date().getUTCDay();
  const weeks = Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, d) => {
    if (w === 52 && d > today) return null;
    const busy = 0.3 + 0.45 * Math.sin(w / 7) ** 2 + (d > 0 && d < 6 ? 0.2 : -0.15);
    return rnd() > busy ? 0 : Math.min(4, 1 + Math.floor(rnd() * 4 * busy));
  }));
  const day = 86400000, now = Date.now();
  const iso = (daysAgo) => new Date(now - daysAgo * day).toISOString();
  return {
    login: 'sample',
    sample: true,
    createdAt: '2018-04-12T00:00:00Z',
    publicRepos: 42,
    followers: 128,
    stars: 214,
    languages: [
      { name: 'TypeScript', share: 0.38 }, { name: 'Python', share: 0.22 }, { name: 'JavaScript', share: 0.18 },
      { name: 'PHP', share: 0.12 }, { name: 'Dart', share: 0.1 },
    ],
    latest: [
      { name: 'ai-support-agent', url: '#', pushedAt: iso(1) },
      { name: 'menu-ordering', url: '#', pushedAt: iso(3) },
      { name: 'storefront-kit', url: '#', pushedAt: iso(6) },
      { name: 'workflow-engine', url: '#', pushedAt: iso(11) },
    ],
    top: [
      { name: 'storefront-kit', description: 'Headless Shopify storefront with sub-second pages, a custom checkout and server-side analytics.', url: '#', homepage: 'https://storefront.example.com', stars: 48, language: 'TypeScript' },
      { name: 'ai-support-agent', description: 'Support assistant that answers from your own docs with retrieval, citations and human hand-off.', url: '#', homepage: '', stars: 57, language: 'Python' },
      { name: 'menu-ordering', description: 'Online ordering for restaurants: menus, modifiers, POS sync and kitchen tickets in real time.', url: '#', homepage: 'https://order.example.com', stars: 31, language: 'TypeScript' },
      { name: 'workflow-engine', description: 'Webhook-driven automation that replaces copy-paste between CRM, shop and accounting tools.', url: '#', homepage: '', stars: 22, language: 'TypeScript' },
    ],
    pinned: [],
    calendar: { total: weeks.flat().reduce((a, l) => a + [0, 1, 3, 6, 10][l ?? 0], 0), weeks },
    fetchedAt: new Date().toISOString(),
  };
}
