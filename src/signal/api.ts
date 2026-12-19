import { summarizeChecks } from "./contributions.ts";
import type { CheckRun } from "./contributions.ts";
import type {
  Activity,
  Contribution,
  Day,
  GitHubData,
  Opportunity,
  PackageData,
  Profile,
  Repo,
} from "./types";

const cache = new Map<string, { data: unknown; time: number }>();
const pending = new Map<string, Promise<unknown>>();
const cooldown = new Map<string, { until: number; message: string }>();
let nextCratesRequest = 0;
export const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : "This source could not be loaded.";
export function safeUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}
export function resetCache() {
  cache.clear();
}
export async function request<T>(url: string): Promise<T> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.time < 300_000) return hit.data as T;
  const origin = new URL(url).origin;
  const limited = cooldown.get(origin);
  if (limited && limited.until > Date.now()) throw new Error(limited.message);
  if (pending.has(url)) return pending.get(url) as Promise<T>;
  const promise = (async () => {
    // crates.io requests are spaced by one second rather than burst across all packages.
    if (origin === "https://crates.io") {
      const delay = Math.max(0, nextCratesRequest - Date.now());
      nextCratesRequest = Date.now() + delay + 1000;
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers:
          origin === "https://api.github.com"
            ? { Accept: "application/vnd.github+json" }
            : {},
      });
      if (!response.ok) {
        if (
          response.status === 429 ||
          (response.status === 403 &&
            response.headers.get("x-ratelimit-remaining") === "0")
        ) {
          const reset =
            Number(response.headers.get("x-ratelimit-reset")) * 1000;
          const retry = Number(response.headers.get("retry-after")) * 1000;
          const until =
            reset > Date.now() ? reset : Date.now() + (retry || 60_000);
          const message = `Public API rate limit reached. Retry after ${new Date(until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`;
          cooldown.set(origin, { until, message });
          throw new Error(message);
        }
        throw new Error(
          response.status === 404
            ? "Not found. Check this source in Settings."
            : `Source returned HTTP ${response.status}. Try again later.`,
        );
      }
      const data = (await response.json()) as T;
      cache.set(url, { data, time: Date.now() });
      return data;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError")
        throw new Error(
          "Source timed out. Retry when your connection is ready.",
        );
      throw error;
    } finally {
      clearTimeout(timer);
      pending.delete(url);
    }
  })();
  pending.set(url, promise);
  return promise;
}

async function githubPages<T>(path: string): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const batch = await request<T[]>(
      `https://api.github.com/${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`,
    );
    rows.push(...batch);
    if (batch.length < 100) return rows;
  }
  throw new Error(
    "This account exceeds the 2,000-repository safety limit; totals are unavailable.",
  );
}
export async function loadGitHub(username: string): Promise<GitHubData> {
  const u = encodeURIComponent(username);
  const [user, repos] = await Promise.all([
    request<{
      name: string;
      login: string;
      avatar_url: string;
      html_url: string;
    }>(`https://api.github.com/users/${u}`),
    githubPages<Repo>(`users/${u}/repos?type=owner&sort=pushed`),
  ]);
  let issues = 0,
    prs = 0,
    countsError: string | undefined;
  try {
    // GitHub repository open_issues_count includes PRs. Search counts keep the two metrics distinct.
    for (const kind of ["issue", "pr"] as const) {
      const result = await request<{
        total_count: number;
        incomplete_results: boolean;
      }>(
        `https://api.github.com/search/issues?q=${encodeURIComponent(`user:${username} is:open is:${kind}`)}&per_page=1`,
      );
      if (result.incomplete_results)
        throw new Error("GitHub returned incomplete issue counts.");
      if (kind === "issue") issues = result.total_count;
      else prs = result.total_count;
    }
  } catch (e) {
    countsError = errorMessage(e);
  }
  return {
    ...user,
    repos,
    issues,
    prs,
    countsError,
    stars: repos.reduce((s, r) => s + r.stargazers_count, 0),
    forks: repos.reduce((s, r) => s + r.forks_count, 0),
  };
}
export const loadActivity = (username: string) =>
  request<Activity[]>(
    `https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=12`,
  );

export function downloadWindow(now = new Date()): {
  start: string;
  end: string;
} {
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1),
  );
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 29);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}
export function combineDays(series: Day[][]): Day[] {
  const totals = new Map<string, number>();
  for (const days of series)
    for (const day of days)
      totals.set(day.day, (totals.get(day.day) ?? 0) + day.downloads);
  return [...totals]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, downloads]) => ({ day, downloads }));
}
export async function loadPackage(
  name: string,
  ecosystem: PackageData["ecosystem"],
  window: ReturnType<typeof downloadWindow>,
): Promise<PackageData> {
  const encoded = encodeURIComponent(name);
  if (ecosystem === "npm") {
    const data = await request<{
      start: string;
      end: string;
      downloads: Day[];
    }>(
      `https://api.npmjs.org/downloads/range/${window.start}:${window.end}/${encoded}`,
    );
    if (!Array.isArray(data.downloads))
      throw new Error("npm returned an unexpected download response.");
    return {
      name,
      ecosystem,
      url: `https://www.npmjs.com/package/${encoded}`,
      days: data.downloads,
      total: data.downloads.reduce((s, d) => s + d.downloads, 0),
      start: data.start,
      end: data.end,
    };
  }
  const data = await request<{
    version_downloads: { date: string; downloads: number }[];
    meta?: { extra_downloads?: { date: string; downloads: number }[] };
  }>(`https://crates.io/api/v1/crates/${encoded}/downloads`);
  if (!Array.isArray(data.version_downloads))
    throw new Error("crates.io returned an unexpected download response.");
  // extra_downloads contains older versions not present in version_downloads; include both.
  const days = combineDays([
    [...data.version_downloads, ...(data.meta?.extra_downloads ?? [])]
      .map((d) => ({ day: d.date.slice(0, 10), downloads: d.downloads }))
      .filter((d) => d.day >= window.start && d.day <= window.end),
  ]);
  if (!days.length)
    throw new Error("No download history is available for this date range.");
  return {
    name,
    ecosystem,
    url: `https://crates.io/crates/${encoded}`,
    days,
    total: days.reduce((s, d) => s + d.downloads, 0),
    ...window,
  };
}

export function parsePullUrl(value: string) {
  const match =
    /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/([1-9]\d*)\/?$/.exec(
      value,
    );
  if (!match)
    throw new Error(
      "Use a GitHub pull request URL, such as https://github.com/owner/repo/pull/123.",
    );
  return { owner: match[1], repo: match[2], number: Number(match[3]) };
}
export async function loadContribution(url: string): Promise<Contribution> {
  const ref = parsePullUrl(url);
  const base = `https://api.github.com/repos/${ref.owner}/${ref.repo}`;
  const pr = await request<{
    title: string;
    state: "open" | "closed";
    merged_at: string | null;
    draft: boolean;
    comments: number;
    review_comments: number;
    updated_at: string;
    created_at: string;
    user: { login: string } | null;
    requested_reviewers?: { login: string }[];
    requested_teams?: { slug: string }[];
    head: { sha: string };
  }>(`${base}/pulls/${ref.number}`);
  const result: Contribution = {
    url,
    repo: `${ref.owner}/${ref.repo}`,
    number: ref.number,
    title: pr.title,
    state: pr.merged_at ? "merged" : pr.state,
    draft: pr.draft,
    comments: pr.comments,
    reviewComments: pr.review_comments,
    updatedAt: pr.updated_at,
    createdAt: pr.created_at,
    author: pr.user?.login,
    requestedReviewers: pr.requested_reviewers?.map(r => r.login),
    requestedTeams: pr.requested_teams?.map(t => t.slug),
  };
  const [reviews, ci, checks] = await Promise.allSettled([
    githubPages<{ user: { login: string } | null; state: string; submitted_at?: string }>(
      `repos/${ref.owner}/${ref.repo}/pulls/${ref.number}/reviews`,
    ),
    request<{ state: string; total_count: number }>(
      `${base}/commits/${pr.head.sha}/status`,
    ),
    request<{ total_count: number; check_runs: CheckRun[] }>(
      `${base}/commits/${pr.head.sha}/check-runs?filter=latest&per_page=100`,
    ),
  ]);
  if (reviews.status === "fulfilled")
    result.reviews = reviews.value.map((r) => ({
      user: r.user?.login ?? "Unknown reviewer",
      state: r.state,
      submittedAt: r.submitted_at,
    }));
  if (ci.status === "fulfilled")
    result.ci = ci.value.total_count
      ? ci.value.state
      : "No commit statuses reported";
  if (checks.status === "fulfilled")
    result.checks = checks.value.total_count > checks.value.check_runs.length
      ? "Partial check runs (more than 100)" : summarizeChecks(checks.value.check_runs);
  if (reviews.status === "rejected" || ci.status === "rejected" || checks.status === "rejected")
    result.detailsError =
      "Some review, commit-status or check-run details are unavailable.";
  return result;
}

/** Search is bounded: the 30 most recently updated public open authored PRs. */
export async function discoverContributions(username: string) {
  const query = encodeURIComponent(`author:${username} is:pr is:open`);
  const data = await request<{ total_count: number; incomplete_results: boolean; items: { html_url: string }[] }>(
    `https://api.github.com/search/issues?q=${query}&sort=updated&order=desc&per_page=30`,
  );
  return { urls: data.items.flatMap(item => {
    try { const ref = parsePullUrl(item.html_url); return [`https://github.com/${ref.owner}/${ref.repo}/pull/${ref.number}`]; }
    catch { return []; }
  }), partial: data.incomplete_results || data.total_count > data.items.length };
}
export function canonicalPullUrl(url: string) {
  const ref = parsePullUrl(url);
  return `https://github.com/${ref.owner.toLowerCase()}/${ref.repo.toLowerCase()}/pull/${ref.number}`;
}

export async function loadJobs(): Promise<Opportunity[]> {
  const data = await request<{
    data: {
      slug: string;
      title: string;
      company_name: string;
      url: string;
      tags: string[];
      location: string;
      remote: boolean;
      created_at: number;
    }[];
  }>("https://www.arbeitnow.com/api/job-board-api");
  if (!Array.isArray(data.data))
    throw new Error("The job feed returned an unexpected response.");
  return data.data
    .filter((j) => safeUrl(j.url))
    .map((j) => ({
      id: j.slug,
      title: j.title,
      company: j.company_name,
      url: j.url,
      tags: j.tags ?? [],
      location: j.location,
      remote: j.remote,
      source: "Arbeitnow",
      category: "Jobs",
      publishedAt: new Date(j.created_at * 1000).toISOString(),
      eligibility:
        "Check the listing for work authorization, experience and location requirements.",
    }));
}
export function relevance(item: Opportunity, interests: string[]): string[] {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const text = ` ${normalize(`${item.title} ${item.tags.join(" ")}`)} `;
  return interests.filter((interest) => {
    const keyword = normalize(interest);
    return keyword.length > 0 && text.includes(` ${keyword} `);
  });
}
export function validateProfile(value: unknown): Profile {
  const p = value as Profile;
  if (
    !p ||
    typeof p.username !== "string" ||
    !/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(p.username)
  )
    throw new Error("Enter a valid GitHub username.");
  for (const key of ["npm", "crates", "contributions", "interests"] as const) {
    if (
      !Array.isArray(p[key]) ||
      p[key].some((v) => typeof v !== "string" || !v.trim()) ||
      p[key].length > (key === "interests" ? 30 : 15)
    )
      throw new Error(
        `Check ${key}: use non-empty entries (up to ${key === "interests" ? 30 : 15}).`,
      );
  }
  if (
    p.npm.some((n) => !/^(?:@[a-z\d_.-]+\/)?[a-z\d_.-]+$/i.test(n)) ||
    p.crates.some((n) => !/^[a-z\d_-]+$/i.test(n))
  )
    throw new Error("One or more package names are invalid.");
  p.contributions.forEach(parsePullUrl);
  return {
    username: p.username,
    npm: [...new Set(p.npm)],
    crates: [...new Set(p.crates)],
    contributions: [...new Set(p.contributions.map(canonicalPullUrl))],
    interests: [...new Set(p.interests)],
    jobsEnabled: p.jobsEnabled === true,
  };
}
