// Shared by the browser and CLI. UiPath BeginSession limits the entire encoded input to 10,000 characters.
export function compactSnapshot(snapshot) {
  const result = {
    ...snapshot,
    missingSources: [...(snapshot.missingSources ?? [])],
  };
  result.packages = snapshot.packages.map((p) => {
    const days = p.days ?? [];
    const complete =
      days.length === 30 && days.every((d) => Number.isFinite(d.downloads));
    return {
      name: p.name,
      ecosystem: p.ecosystem,
      url: p.url,
      start: p.start,
      end: p.end,
      total: p.total,
      firstHalfDownloads:
        p.firstHalfDownloads ??
        (complete
          ? days.slice(0, 15).reduce((s, d) => s + d.downloads, 0)
          : null),
      secondHalfDownloads:
        p.secondHalfDownloads ??
        (complete ? days.slice(15).reduce((s, d) => s + d.downloads, 0) : null),
    };
  });
  const pick = (values, limit, label) => {
    const rows = values ?? [];
    if (rows.length > limit)
      result.missingSources.push(
        `Transport coverage: ${limit} of ${rows.length} supplied ${label} included, in source/relevance order.`,
      );
    return rows.slice(0, limit);
  };
  result.activity = pick(snapshot.activity, 6, "recent public events");
  result.contributions = pick(snapshot.contributions, 5, "tracked PRs").map(
    (p) => ({
      url: p.url,
      title: p.title,
      repo: p.repo,
      number: p.number,
      state: p.state,
      comments: p.comments,
      reviewComments: p.reviewComments,
      updatedAt: p.updatedAt,
      ci: p.ci,
    }),
  );
  result.opportunities = pick(
    snapshot.opportunities,
    5,
    "matching opportunities",
  );
  return result;
}
export function snapshotInput(snapshot, requestKey) {
  const compact = compactSnapshot(snapshot);
  const encode = () => ({ snapshotJson: JSON.stringify(compact), requestKey });
  const original = {
    opportunities: compact.opportunities.length,
    activity: compact.activity.length,
    contributions: compact.contributions.length,
  };
  // Keep all package metrics. Reduce optional detail only when needed, and disclose every omitted collection.
  for (const key of ["activity", "opportunities", "contributions"]) {
    while (JSON.stringify(encode()).length > 9500 && compact[key].length)
      compact[key].pop();
    if (compact[key].length < original[key])
      compact.missingSources.push(
        `Input budget: ${compact[key].length} of ${original[key]} selected ${key} included.`,
      );
  }
  const input = encode();
  if (JSON.stringify(input).length > 10000)
    throw new Error(
      "Snapshot exceeds UiPath’s 10,000-character input budget. Reduce tracked packages or long profile/source text.",
    );
  return input;
}
