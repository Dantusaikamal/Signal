import type { Contribution } from "./types";

export type Review = { user: string; state: string; submittedAt?: string };
export type CheckRun = {
  name: string; status: string; conclusion: string | null;
  started_at?: string | null; completed_at?: string | null;
  app?: { id: number } | null; id: number;
};
export type Lane = "changes" | "waiting" | "reviewed" | "draft" | "closed" | "unknown";
export const laneLabels: Record<Lane, string> = {
  changes: "Changes requested", waiting: "Awaiting review", reviewed: "Reviewed",
  draft: "Draft", closed: "Closed / merged", unknown: "Review unknown",
};
const latestFirst = (a: Review, b: Review) =>
  (b.submittedAt ?? "").localeCompare(a.submittedAt ?? "");

/** A later comment does not dismiss an earlier changes-requested review. */
export function reviewSummary(reviews: Review[], author?: string) {
  const submitted = reviews.filter(r => r.state !== "PENDING" &&
    r.user.toLowerCase() !== author?.toLowerCase());
  const decisive = new Map<string, Review>();
  for (const r of [...submitted].sort(latestFirst)) {
    if (["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(r.state) &&
        !decisive.has(r.user.toLowerCase())) decisive.set(r.user.toLowerCase(), r);
  }
  return { lastReviewAt: [...submitted].sort(latestFirst)[0]?.submittedAt,
    changesRequested: [...decisive.values()].some(r => r.state === "CHANGES_REQUESTED"),
    approved: [...decisive.values()].some(r => r.state === "APPROVED") };
}

export function classify(p: Contribution): Lane {
  if (p.state !== "open") return "closed";
  if (p.draft) return "draft";
  if (!p.reviews) return "unknown";
  const summary = reviewSummary(p.reviews, p.author);
  if (summary.changesRequested) return "changes";
  if (p.requestedReviewers?.length || p.requestedTeams?.length) return "waiting";
  if (summary.approved) return "reviewed";
  // Without requested reviewers, no approval is still only a heuristic.
  return "waiting";
}
export function reviewAgeDays(p: Contribution, now = Date.now()): number | null {
  if (!p.reviews) return null;
  const at = reviewSummary(p.reviews, p.author).lastReviewAt ?? p.createdAt;
  if (!at || !Number.isFinite(Date.parse(at))) return null;
  return Math.max(0, Math.floor((now - Date.parse(at)) / 86400000));
}
export function sortContributions(items: Contribution[], now = Date.now()) {
  const priority: Record<Lane, number> = { changes: 0, waiting: 1, unknown: 2, reviewed: 3, draft: 4, closed: 5 };
  return [...items].sort((a,b) => priority[classify(a)] - priority[classify(b)] ||
    (reviewAgeDays(b, now) ?? -1) - (reviewAgeDays(a, now) ?? -1) ||
    a.url.localeCompare(b.url));
}
export function summarizeChecks(runs: CheckRun[]): string {
  if (!runs.length) return "No check runs";
  const latest = new Map<string, CheckRun>();
  for (const run of [...runs].sort((a,b) => b.id - a.id)) {
    const key = JSON.stringify([run.app?.id ?? null, run.name]);
    if (!latest.has(key)) latest.set(key, run);
  }
  const values = [...latest.values()];
  if (values.some(r => ["failure","timed_out","action_required","cancelled","startup_failure","stale"].includes(r.conclusion ?? ""))) return "Attention needed";
  if (values.some(r => r.status !== "completed")) return "Pending";
  if (values.every(r => ["success","neutral","skipped"].includes(r.conclusion ?? ""))) return "Completed (success / neutral / skipped)";
  return "Unknown conclusion";
}
