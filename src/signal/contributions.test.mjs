import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, reviewSummary, reviewAgeDays, sortContributions, summarizeChecks } from "./contributions.ts";
const pr = (overrides = {}) => ({
  url:"https://github.com/test/repo/pull/1", state:"open", draft:false, createdAt:"2026-10-01T00:00:00Z", updatedAt:"2026-12-19T00:00:00Z", author:"octocat", reviews:[], ...overrides
});
const review = (state, submittedAt, user="maintainer") => ({state, submittedAt, user});
test("later comments do not cancel changes requested; later approval does", () => {
  const changes = review("CHANGES_REQUESTED","2026-11-01");
  const comment = review("COMMENTED","2026-11-02");
  assert.equal(classify(pr({reviews:[changes,comment]})), "changes");
  assert.equal(classify(pr({reviews:[changes,comment,review("APPROVED","2026-11-03")]})), "reviewed");
  assert.equal(classify(pr({reviews:[changes,review("DISMISSED","2026-11-03")]})), "waiting");
});
test("reviews from author and pending reviews do not count as review activity", () => {
  const result = reviewSummary([review("APPROVED","2026-11-01","OCTOCAT"),review("PENDING","2026-11-02")],"octocat");
  assert.equal(result.approved,false);
  assert.equal(result.lastReviewAt,undefined);
});
test("review requests, drafts, unknown and merged states stay distinct", () => {
  assert.equal(classify(pr({reviews:[review("APPROVED","2026-11-01")],requestedTeams:["team"]})), "waiting");
  assert.equal(classify(pr({draft:true})), "draft");
  assert.equal(classify(pr({reviews:undefined})), "unknown");
  assert.equal(classify(pr({state:"merged"})), "closed");
});
test("review age ignores general PR updatedAt and missing reviews are unknown", () => {
  const now = Date.parse("2026-12-19T00:00:00Z");
  assert.equal(reviewAgeDays(pr({reviews:[review("COMMENTED","2026-12-01")]}),now),18);
  assert.equal(reviewAgeDays(pr({reviews:undefined}),now),null);
  assert.equal(reviewAgeDays(pr(),now),79);
});
test("inbox sorts changes first, then oldest awaiting review independent of CI", () => {
  const old = pr({url:"old",ci:"success"});
  const fresh = pr({url:"fresh",createdAt:"2026-12-18",ci:"failure"});
  const changes = pr({url:"changes",reviews:[review("CHANGES_REQUESTED","2026-12-19")]});
  assert.deepEqual(sortContributions([fresh,old,changes], Date.parse("2026-12-19")).map(x=>x.url),["changes","old","fresh"]);
});
test("check summary distinguishes missing, pending, attention and neutral", () => {
  const run = (id,name,status,conclusion,app=1) => ({id,name,status,conclusion,app:{id:app}});
  assert.equal(summarizeChecks([]),"No check runs");
  assert.equal(summarizeChecks([run(1,"build","completed","failure"),run(2,"build","completed","success")]),"Completed (success / neutral / skipped)");
  assert.equal(summarizeChecks([run(1,"build","in_progress",null)]),"Pending");
  assert.equal(summarizeChecks([run(1,"build","completed","failure"),run(2,"build","completed","success",2)]),"Attention needed");
  assert.equal(summarizeChecks([run(1,"test","completed","neutral")]),"Completed (success / neutral / skipped)");
});
