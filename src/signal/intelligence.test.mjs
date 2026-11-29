import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compactSnapshot, snapshotInput } from "./transport.mjs";
import { buildSnapshot, parseBriefing } from "./intelligence.ts";
import { PendingIntelligenceError, waitForIntelligence } from "./run-job.ts";
const folder = new URL(
  "../../automation/SignalIntelligence/SignalBriefing/.flow-sdk/",
  import.meta.url,
);
const prepare = new Function(
  "$vars",
  readFileSync(new URL("prepare.js", folder), "utf8"),
);
const validate = new Function(
  "$vars",
  readFileSync(new URL("validate-report.js", folder), "utf8"),
);

test("saved receipt requires an actual Data Fabric ID", () => {
  const receipt = new Function("$vars", readFileSync(new URL("receipt.js", folder), "utf8"));
  assert.deepEqual(receipt({saveBriefing: {output: {Id: "persisted-record"}}}), {recordId: "persisted-record"});
  assert.throws(() => receipt({saveBriefing: {output: {}}}), /did not return/);
});
test("UiPath transport preserves package totals and half-window trends within the encoded input budget", () => {
  const raw = snapshot();
  raw.packages[0] = {
    ...pkg,
    days: Array.from({ length: 30 }, (_, i) => ({
      day: `2026-11-${i + 1}`,
      downloads: i + 1,
    })),
  };
  const compact = compactSnapshot(raw);
  assert.equal(compact.packages[0].total, 1234);
  assert.equal(compact.packages[0].firstHalfDownloads, 120);
  assert.equal(compact.packages[0].secondHalfDownloads, 345);
  assert.equal(compact.packages[0].days, undefined);
  const input = snapshotInput(raw, "request-123");
  assert.ok(JSON.stringify(input).length <= 10000);
});
test("report and citation fields round-trip without relying on unavailable long-text storage", () => {
  const result = report();
  assert.ok(result.storageReportJson.length <= 10000);
  assert.ok(result.evidenceJson.length <= 10000);
  const stored = {
    ...JSON.parse(result.storageReportJson),
    evidence: JSON.parse(result.evidenceJson),
  };
  assert.deepEqual(parseBriefing(stored), parseBriefing(result.reportJson));
});
const empty = { loading: false },
  missing = { loading: false, error: "rate limited" };
const profile = {
  username: "octocat",
  npm: ["fixture"],
  crates: [],
  contributions: [],
  interests: ["Rust"],
  jobsEnabled: true,
};
const pkg = {
  name: "fixture",
  ecosystem: "npm",
  url: "https://www.npmjs.com/package/fixture",
  start: "2026-10-30",
  end: "2026-11-28",
  total: 1234,
  days: [],
};
function snapshot(overrides = {}) {
  return buildSnapshot({
    profile,
    window: { start: pkg.start, end: pkg.end },
    github: missing,
    activity: missing,
    packages: { "npm:fixture": { data: pkg, loading: false } },
    jobs: { data: [], loading: false },
    custom: [],
    contributions: { data: { items: [], failures: [] }, loading: false },
    ...overrides,
  });
}
function prepared(value = snapshot()) {
  return prepare({
    start: {
      output: {
        snapshotJson: JSON.stringify(value),
        requestKey: "unit-test-request",
      },
    },
  });
}
function answer() {
  return {
    executiveBriefing:
      "Fixture report: package adoption is available; GitHub is unavailable.",
    milestones: [
      {
        title: "Current adoption marker",
        detail: "The supplied window contains 1,234 downloads.",
        evidenceIds: ["package-0"],
      },
    ],
    actions: [
      {
        priority: "Medium",
        title: "Review package docs",
        detail: "Help people evaluate the package.",
        evidenceIds: ["package-0"],
      },
    ],
    opportunities: [],
    limitations: [],
  };
}
function report(analysis = answer(), source = prepared()) {
  return validate({
    analyst: { output: analysis },
    prepare: { output: source },
  });
}
test("missing GitHub remains null and has explicit gaps, while package data survives", () => {
  const s = snapshot();
  assert.equal(s.github, null);
  assert.equal(s.packages[0].total, 1234);
  assert.ok(s.missingSources.some((v) => v.includes("rate limited")));
  assert.equal(s.profile.username, "octocat");
});
test("failed issue search never becomes invented zero counts", () => {
  const s = snapshot({
    github: {
      loading: false,
      data: {
        stars: 4,
        repos: [],
        issues: 0,
        prs: 0,
        countsError: "rate limited",
        html_url: "https://github.com/octocat",
      },
    },
  });
  assert.equal(s.github.openIssues, null);
  assert.equal(s.github.incomingPullRequests, null);
  assert.equal(s.github.stars, 4);
});
test("Flow preparation creates evidence only for available sources", () => {
  const s = prepared();
  const e = JSON.parse(s.evidenceJson);
  assert.ok(e.some((v) => v.id === "package-0"));
  assert.ok(!e.some((v) => v.id === "github-stars"));
  assert.match(s.limitationsJson, /No prior saved snapshot/);
  assert.match(s.limitationsJson, /No opportunity records/);
});
test("Flow report is grounded, structured and suitable for full-value persistence", () => {
  const result = report();
  const parsed = parseBriefing(result.reportJson);
  assert.equal(parsed.actions[0].priority, "Medium");
  assert.equal(parsed.evidence[0].id, "package-0");
  assert.equal(parsed.model, "gpt-5-mini-2025-08-07");
});
test("invented citations and invented opportunity IDs are rejected before persistence", () => {
  const a = answer();
  a.actions[0].evidenceIds = ["fabricated"];
  assert.throws(() => report(a), /outside the supplied/);
  const b = answer();
  b.opportunities = [
    {
      opportunityId: "unknown",
      evidenceIds: ["package-0"],
      explanation: "No source",
    },
  ];
  assert.throws(() => report(b), /invented an opportunity/);
});
test("opportunity matching requires both developer evidence and the exact supplied source", () => {
  const s = snapshot();
  s.opportunities = [
    {
      id: "public-job",
      title: "Rust engineer",
      url: "https://example.org/job",
      category: "Jobs",
      tags: ["Rust"],
      source: "Unit test fixture",
      eligibility: "See source",
      location: "Remote",
    },
  ];
  const p = prepared(s);
  const a = answer();
  a.opportunities = [
    {
      opportunityId: "opportunity-0",
      explanation: "Package work is relevant to the supplied Rust role.",
      evidenceIds: ["opportunity-0", "package-0"],
    },
  ];
  const result = JSON.parse(report(a, p).reportJson);
  assert.equal(result.opportunities[0].url, s.opportunities[0].url);
  a.opportunities[0].evidenceIds = ["opportunity-0"];
  assert.throws(() => report(a, p), /developer evidence/);
});
test("expired opportunities are not presented as actionable matches", () => {
  const s = snapshot();
  s.opportunities = [
    {
      id: "expired",
      title: "Rust CFP",
      url: "https://example.org/cfp",
      category: "Conference CFPs",
      tags: ["Rust"],
      source: "Unit test fixture",
      eligibility: "See source",
      location: "Online",
      deadline: "2020-01-01",
    },
  ];
  const a = answer();
  a.opportunities = [
    {
      opportunityId: "opportunity-0",
      explanation: "Expired",
      evidenceIds: ["opportunity-0", "package-0"],
    },
  ];
  assert.throws(() => report(a, prepared(s)), /expired/);
});
test("malformed and truncated saved reports fail visibly", () => {
  assert.throws(() => parseBriefing('{"schemaVersion":1}'), /invalid/);
  assert.throws(() => parseBriefing("HasValue=true Length=12000"));
  const result = JSON.parse(report().reportJson);
  result.actions[0].evidenceIds = ["unknown"];
  assert.throws(() => parseBriefing(result), /unsupported evidence/);
});
test("a successful job needs both report and Data Fabric record receipt", async () => {
  const output = report();
  let reads = 0;
  const result = await waitForIntelligence(
    {
      read: async () => {
        reads++;
        return { state: "Successful" };
      },
      output: async () => ({
        briefingJson: output.reportJson,
        recordId: "record-123",
      }),
    },
    { key: "job-123", folderId: 4, state: "Running" },
    { intervalMs: 0 },
  );
  assert.equal(result.recordId, "record-123");
  assert.equal(reads, 1);
  await assert.rejects(
    waitForIntelligence(
      {
        read: async () => ({ state: "Successful" }),
        output: async () => ({ briefingJson: output.reportJson }),
      },
      { key: "job", folderId: 4, state: "Successful" },
    ),
    /saved briefing receipt/,
  );
});
test("faults do not fetch output or claim a successful save", async () => {
  let fetched = false;
  await assert.rejects(
    waitForIntelligence(
      {
        read: async () => ({ state: "Faulted" }),
        output: async () => {
          fetched = true;
          return {};
        },
      },
      { key: "job", folderId: 4, state: "Running" },
      { intervalMs: 0 },
    ),
    /Faulted/,
  );
  assert.equal(fetched, false);
});
test("timeout carries the same receipt so polling can resume without restarting", async () => {
  await assert.rejects(
    waitForIntelligence(
      { read: async () => ({ state: "Running" }), output: async () => null },
      { key: "original-job", folderId: 4, state: "Running" },
      { timeoutMs: 0 },
    ),
    (e) =>
      e instanceof PendingIntelligenceError && e.job.key === "original-job",
  );
});
