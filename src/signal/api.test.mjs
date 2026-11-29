import { test } from "node:test";
import assert from "node:assert/strict";
import {
  combineDays,
  downloadWindow,
  parsePullUrl,
  relevance,
  request,
  resetCache,
  safeUrl,
  validateProfile,
  loadPackage,
} from "./api.ts";

test("download window covers 30 complete UTC days across a leap-year boundary", () => {
  assert.deepEqual(downloadWindow(new Date("2024-03-01T00:05:00Z")), {
    start: "2024-01-31",
    end: "2024-02-29",
  });
});
test("version downloads combine by date, not by version or input order", () => {
  assert.deepEqual(
    combineDays([
      [
        { day: "2026-11-02", downloads: 4 },
        { day: "2026-11-01", downloads: 3 },
      ],
      [{ day: "2026-11-02", downloads: 6 }],
    ]),
    [
      { day: "2026-11-01", downloads: 3 },
      { day: "2026-11-02", downloads: 10 },
    ],
  );
});
test("unsafe source URLs and invalid PR URLs cannot become external links", () => {
  assert.equal(safeUrl("javascript:alert(1)"), undefined);
  assert.equal(safeUrl("http://example.com"), undefined);
  assert.throws(() =>
    parsePullUrl("https://example.com/flutter/flutter/pull/193673"),
  );
  assert.deepEqual(
    parsePullUrl("https://github.com/flutter/flutter/pull/193673"),
    { owner: "flutter", repo: "flutter", number: 193673 },
  );
});
test("profile import validates types, deduplicates and rejects invalid package names", () => {
  const p = {
    username: "octocat",
    npm: ["react", "react"],
    crates: [],
    contributions: [],
    interests: ["Rust"],
    jobsEnabled: true,
  };
  assert.deepEqual(validateProfile(p).npm, ["react"]);
  assert.throws(() => validateProfile({ ...p, npm: ["../private"] }));
  assert.throws(() => validateProfile({ ...p, interests: [null] }));
});
test("relevance explains only supplied interest matches", () => {
  assert.deepEqual(
    relevance({ title: "Backend engineer", tags: ["Rust"] }, [
      "Backend",
      "Rust",
      "Flutter",
    ]),
    ["Backend", "Rust"],
  );
  assert.deepEqual(
    relevance({ title: "Trust engineer", tags: [] }, ["Rust"]),
    [],
  );
});
test("requests deduplicate in-flight calls, cache successes and surface missing data", async () => {
  const original = globalThis.fetch;
  resetCache();
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls++;
    await new Promise((r) => setTimeout(r, 5));
    return String(url).endsWith("missing")
      ? new Response("", { status: 404 })
      : Response.json({ count: 5 });
  };
  try {
    const url = "https://test.signal.invalid/cache";
    assert.deepEqual(await Promise.all([request(url), request(url)]), [
      { count: 5 },
      { count: 5 },
    ]);
    await request(url);
    assert.equal(calls, 1);
    await assert.rejects(
      request("https://test.signal.invalid/missing"),
      /Not found/,
    );
  } finally {
    globalThis.fetch = original;
    resetCache();
  }
});
test("a rate-limited origin does not block another ecosystem", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls++;
    return String(url).includes("limited")
      ? new Response("", { status: 429, headers: { "retry-after": "60" } })
      : Response.json({ ok: true });
  };
  try {
    await assert.rejects(
      request("https://limited.signal.invalid/one"),
      /rate limit/,
    );
    await assert.rejects(
      request("https://limited.signal.invalid/two"),
      /rate limit/,
    );
    assert.equal(calls, 1);
    assert.deepEqual(await request("https://other.signal.invalid/ok"), {
      ok: true,
    });
  } finally {
    globalThis.fetch = original;
    resetCache();
  }
});
test("crate totals include older-version extra downloads only within the requested window", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    Response.json({
      version_downloads: [
        { date: "2026-11-01", downloads: 10 },
        { date: "2026-11-01", downloads: 5 },
        { date: "2026-10-01", downloads: 100 },
      ],
      meta: { extra_downloads: [{ date: "2026-11-01", downloads: 3 }] },
    });
  try {
    const data = await loadPackage("fixture", "crates.io", {
      start: "2026-11-01",
      end: "2026-11-30",
    });
    assert.equal(data.total, 18);
    assert.deepEqual(data.days, [{ day: "2026-11-01", downloads: 18 }]);
  } finally {
    globalThis.fetch = original;
    resetCache();
  }
});
