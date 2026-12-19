import type {
  Activity,
  Contribution,
  GitHubData,
  Opportunity,
  PackageData,
  Profile,
  Resource,
} from "./types";
import { sortContributions } from "./contributions.ts";
import { relevance } from "./api.ts";
import { compactSnapshot } from "./transport.mjs";

export interface DeveloperSnapshot {
  schemaVersion: 1;
  profile: { username: string; interests: string[] };
  window: { start: string; end: string };
  capturedAt: string;
  github: {
    available: true;
    stars: number;
    repositoryCount: number;
    openIssues: number | null;
    incomingPullRequests: number | null;
    url: string;
  } | null;
  packages: (Omit<PackageData, "days"> & {
    days?: PackageData["days"];
    firstHalfDownloads?: number | null;
    secondHalfDownloads?: number | null;
  })[];
  activity: { type: string; repo: string; createdAt: string; url: string }[];
  contributions: Contribution[];
  opportunities: Opportunity[];
  missingSources: string[];
}
export interface Evidence {
  id: string;
  text: string;
  url: string;
}
export interface Finding {
  title: string;
  detail: string;
  evidenceIds: string[];
}
export interface Briefing {
  schemaVersion: 1;
  username: string;
  requestKey: string;
  generatedAt: string;
  capturedAt: string;
  model: string;
  executiveBriefing: string;
  milestones: Finding[];
  actions: (Finding & { priority: "High" | "Medium" | "Low" })[];
  opportunities: {
    id: string;
    title: string;
    url: string;
    category: string;
    source: string;
    eligibility: string;
    deadline: string | null;
    explanation: string;
    evidenceIds: string[];
  }[];
  limitations: string[];
  evidence: Evidence[];
}
export function buildSnapshot(input: {
  profile: Profile;
  window: DeveloperSnapshot["window"];
  github: Resource<GitHubData>;
  activity: Resource<Activity[]>;
  packages: Record<string, Resource<PackageData>>;
  jobs: Resource<Opportunity[]>;
  custom: Opportunity[];
  contributions: Resource<{ items: Contribution[]; failures: string[] }>;
}): DeveloperSnapshot {
  const {
    profile,
    window,
    github,
    activity,
    packages,
    jobs,
    custom,
    contributions,
  } = input;
  const keys = [
    ...profile.npm.map((n) => `npm:${n}`),
    ...profile.crates.map((n) => `crates.io:${n}`),
  ];
  const loaded = keys.flatMap((k) =>
    packages[k]?.data ? [packages[k].data!] : [],
  );
  const missingSources = keys
    .filter((k) => !packages[k]?.data)
    .map((k) => `${k}: ${packages[k]?.error ?? "not yet loaded"}`);
  if (!github.data)
    missingSources.push(
      `GitHub repositories: ${github.error ?? "not yet loaded"}`,
    );
  if (github.data?.countsError)
    missingSources.push(
      `GitHub issue and PR counts: ${github.data.countsError}`,
    );
  if (!activity.data)
    missingSources.push(
      `GitHub public activity: ${activity.error ?? "not yet loaded"}`,
    );
  if (!jobs.data)
    missingSources.push(
      `Opportunity feed: ${jobs.error ?? "not yet loaded or disabled"}`,
    );
  missingSources.push(
    ...(contributions.data?.failures ??
      (profile.contributions.length
        ? ["External PR details not yet loaded."]
        : [])),
  );
  const gh = github.data;
  const opportunities = [...(jobs.data ?? []), ...custom]
    .filter((o) => relevance(o, profile.interests).length > 0)
    .sort(
      (a, b) =>
        relevance(b, profile.interests).length -
        relevance(a, profile.interests).length,
    )
    .filter((o, i, all) => all.findIndex((other) => other.url === o.url) === i)
    .slice(0, 15);
  return compactSnapshot({
    schemaVersion: 1,
    profile: { username: profile.username, interests: profile.interests },
    window,
    capturedAt: new Date().toISOString(),
    github: gh
      ? {
          available: true,
          stars: gh.stars,
          repositoryCount: gh.repos.length,
          openIssues: gh.countsError ? null : gh.issues,
          incomingPullRequests: gh.countsError ? null : gh.prs,
          url: gh.html_url,
        }
      : null,
    packages: loaded,
    activity: (activity.data ?? []).map((a) => ({
      type: a.type,
      repo: a.repo.name,
      createdAt: a.created_at,
      url: `https://github.com/${a.repo.name}`,
    })),
    contributions: sortContributions(contributions.data?.items ?? []),
    opportunities,
    missingSources,
  }) as DeveloperSnapshot;
}

/** Reject malformed, truncated or unsupported reports rather than showing plausible empty results. */
export function parseBriefing(value: unknown): Briefing {
  const report = typeof value === "string" ? JSON.parse(value) : value;
  if (
    !report ||
    report.schemaVersion !== 1 ||
    typeof report.executiveBriefing !== "string" ||
    !report.executiveBriefing.trim() ||
    typeof report.username !== "string" ||
    typeof report.requestKey !== "string" ||
    !Number.isFinite(Date.parse(report.generatedAt)) ||
    !Array.isArray(report.evidence) ||
    !Array.isArray(report.actions) ||
    !Array.isArray(report.milestones) ||
    !Array.isArray(report.opportunities) ||
    !Array.isArray(report.limitations) ||
    report.limitations.some((l: unknown) => typeof l !== "string")
  )
    throw new Error("UiPath returned an invalid or truncated Signal briefing.");
  const ids = new Set(
    report.evidence.map((e: Evidence) => {
      if (
        !e ||
        typeof e.id !== "string" ||
        typeof e.text !== "string" ||
        typeof e.url !== "string"
      )
        throw new Error("Invalid briefing evidence.");
      return e.id;
    }),
  );
  for (const finding of [
    ...report.actions,
    ...report.milestones,
    ...report.opportunities,
  ]) {
    if (
      !finding ||
      !Array.isArray(finding.evidenceIds) ||
      !finding.evidenceIds.length ||
      finding.evidenceIds.some((id: string) => !ids.has(id))
    )
      throw new Error("Briefing contains an unsupported evidence reference.");
  }
  for (const finding of [...report.actions, ...report.milestones])
    if (typeof finding.title !== "string" || typeof finding.detail !== "string")
      throw new Error("Invalid briefing finding.");
  for (const action of report.actions)
    if (!["High", "Medium", "Low"].includes(action.priority))
      throw new Error("Invalid action priority.");
  for (const opportunity of report.opportunities)
    if (
      typeof opportunity.url !== "string" ||
      !opportunity.url.startsWith("https://") ||
      typeof opportunity.title !== "string" ||
      typeof opportunity.explanation !== "string"
    )
      throw new Error("Invalid opportunity evidence.");
  return report as Briefing;
}
