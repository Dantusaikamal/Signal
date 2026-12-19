import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  ChevronRight,
  Circle,
  Code2,
  Compass,
  Download,
  ExternalLink,
  FileJson,
  GitBranch,
  GitGraph as Github,
  GitFork,
  GitPullRequest,
  Layers,
  LayoutDashboard,
  Loader2,
  Menu,
  Package,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  X,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { buildSnapshot } from "./signal/intelligence";
const IntelligencePage = lazy(() => import("./signal/IntelligencePage"));
import {
  canonicalPullUrl,
  discoverContributions,
  combineDays,
  downloadWindow,
  errorMessage,
  loadActivity,
  loadContribution,
  loadGitHub,
  loadJobs,
  loadPackage,
  relevance,
  resetCache,
  safeUrl,
  validateProfile,
} from "./signal/api";
import { classify, laneLabels, reviewAgeDays, sortContributions } from "./signal/contributions";
import type { Lane } from "./signal/contributions";
import { useResource } from "./signal/useSignal";
import { CATEGORIES, DEFAULT_PROFILE } from "./signal/types";
import type {
  Activity,
  Category,
  Contribution,
  Day,
  GitHubData,
  Opportunity,
  PackageData,
  Profile,
  Resource,
} from "./signal/types";

const NAV = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Open Source", icon: Code2 },
  { name: "Contributions", icon: GitPullRequest },
  { name: "Opportunity Radar", icon: Compass },
  { name: "Intelligence", icon: Sparkles },
  { name: "Settings", icon: Settings2 },
] as const;
type Page = (typeof NAV)[number]["name"];
const count = (n: number) => n.toLocaleString("en-US");
const compact = (n: number) =>
  Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
const date = (s: string) =>
  new Date(s.length === 10 ? `${s}T00:00:00Z` : s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const time = (s?: string) =>
  s
    ? new Date(s).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "Not synced";
const split = (value: string) => [
  ...new Set(
    value
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean),
  ),
];
function Link({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  const url = safeUrl(href);
  return url ? (
    <a
      className={className}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  ) : (
    <span className={className}>{children}</span>
  );
}
function Badge({
  children,
  tone = "",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
function Empty({
  icon: Icon = Layers,
  title,
  text,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <Icon size={25} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
function SourceState({
  resource,
  children,
  label,
}: {
  resource: Resource<unknown>;
  children: ReactNode;
  label: string;
}) {
  if (resource.loading)
    return (
      <div
        className="skeleton-block"
        role="status"
        aria-label={`Loading ${label}`}
      >
        <div className="skeleton" />
        <div className="skeleton short" />
        <div className="skeleton" />
      </div>
    );
  if (resource.error)
    return (
      <div className="source-error" role="status">
        <Circle size={15} />
        <div>
          <strong>{label} unavailable</strong>
          <p>{resource.error}</p>
        </div>
      </div>
    );
  return children;
}
function Panel({
  title,
  eyebrow,
  action,
  children,
  className = "",
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-head">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2>{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Chart({ days, small = false }: { days: Day[]; small?: boolean }) {
  const [selected, setSelected] = useState<number | null>(null);
  if (!days.length)
    return <div className="chart-empty">Download history unavailable</div>;
  const width = 700,
    height = small ? 70 : 180,
    pad = 8,
    max = Math.max(...days.map((d) => d.downloads), 1);
  const points = days.map((d, i) => [
    pad + (i / Math.max(days.length - 1, 1)) * (width - 2 * pad),
    height - pad - (d.downloads / max) * (height - pad * 2),
  ]);
  const path = points
    .map(([x, y], i) => `${i ? "L" : "M"} ${x} ${y}`)
    .join(" ");
  const index =
    selected === null ? days.length - 1 : Math.min(selected, days.length - 1);
  return (
    <div className={`chart ${small ? "small" : ""}`}>
      {!small && (
        <div className="chart-readout">
          <span>{date(days[index].day)}</span>
          <strong>{count(days[index].downloads)} downloads</strong>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${days.length} days of downloads, ${days[0].day} to ${days.at(-1)?.day}`}
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setSelected(
            Math.max(
              0,
              Math.min(
                days.length - 1,
                Math.round(
                  ((e.clientX - box.left) / box.width) * (days.length - 1),
                ),
              ),
            ),
          );
        }}
        onMouseLeave={() => setSelected(null)}
      >
        <title>{days.map((d) => `${d.day}: ${d.downloads}`).join("; ")}</title>
        {!small &&
          [0.25, 0.5, 0.75, 1].map((n) => (
            <line
              key={n}
              x1="0"
              x2={width}
              y1={height * n - pad}
              y2={height * n - pad}
              stroke="currentColor"
              strokeDasharray="3 5"
              className="chart-grid"
            />
          ))}
        <path
          d={`${path} L ${points.at(-1)?.[0]} ${height} L ${pad} ${height} Z`}
          fill="currentColor"
          opacity=".07"
        />
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
        {!small && selected !== null && (
          <>
            <line
              x1={points[index][0]}
              x2={points[index][0]}
              y1="0"
              y2={height}
              stroke="currentColor"
              opacity=".3"
            />
            <circle
              cx={points[index][0]}
              cy={points[index][1]}
              r="4"
              fill="currentColor"
            />
          </>
        )}
      </svg>
      {!small && (
        <div className="chart-axis">
          <span>{date(days[0].day)}</span>
          <span>{date(days[Math.floor(days.length / 2)].day)}</span>
          <span>{date(days.at(-1)!.day)}</span>
        </div>
      )}
    </div>
  );
}
function Stat({
  icon: Icon,
  label,
  value,
  detail,
  loading,
  tone = "",
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  loading?: boolean;
  tone?: string;
}) {
  return (
    <div className={`stat ${tone}`}>
      <div className="stat-label">
        {label}
        <Icon size={16} />
      </div>
      {loading ? (
        <div className="skeleton stat-skeleton" />
      ) : (
        <div className="stat-value">{value}</div>
      )}
      <div className="stat-detail">{detail}</div>
    </div>
  );
}
function PackageRow({
  name,
  ecosystem,
  window,
  generation,
  onResult,
}: {
  name: string;
  ecosystem: PackageData["ecosystem"];
  window: ReturnType<typeof downloadWindow>;
  generation: number;
  onResult: (key: string, value: Resource<PackageData>) => void;
}) {
  const resource = useResource(
    `${ecosystem}:${name}:${window.start}:${generation}`,
    () => loadPackage(name, ecosystem, window),
  );
  useEffect(
    () => onResult(`${ecosystem}:${name}`, resource),
    [ecosystem, name, resource, onResult],
  );
  return (
    <div className="package-row">
      <div className={`package-icon ${ecosystem === "npm" ? "npm" : "rust"}`}>
        <Package size={19} />
      </div>
      <div className="package-name">
        <Link
          href={
            ecosystem === "npm"
              ? `https://www.npmjs.com/package/${encodeURIComponent(name)}`
              : `https://crates.io/crates/${encodeURIComponent(name)}`
          }
        >
          {name}
          <ArrowUpRight size={12} />
        </Link>
        <span>
          {ecosystem} ·{" "}
          {resource.updatedAt
            ? `synced ${time(resource.updatedAt)}`
            : resource.loading
              ? "Syncing…"
              : "Not synced"}
        </span>
      </div>
      <div className="package-spark">
        {resource.data && <Chart days={resource.data.days} small />}
      </div>
      <div className="package-total">
        {resource.loading ? (
          <Loader2 className="spin" size={16} />
        ) : resource.data ? (
          <>
            <strong title={count(resource.data.total)}>
              {compact(resource.data.total)}
            </strong>
            <span>30-day downloads</span>
          </>
        ) : (
          <span className="warning">Unavailable</span>
        )}
      </div>
      {resource.error && <p className="row-error">{resource.error}</p>}
    </div>
  );
}
function ContributionCard({ p, onRemove }: { p: Contribution; onRemove?: () => void }) {
  const lane = classify(p), age = reviewAgeDays(p);
  return (
    <div className="contribution-card">
      <div className="contribution-top">
        <span className={`pr-icon ${p.state}`}><GitPullRequest size={20} /></span>
        <div>
          <p className="muted mono">{p.repo} <span>#{p.number}</span></p>
          <Link href={p.url} className="contribution-title">{p.title}<ArrowUpRight size={15} /></Link>
        </div>
        <Badge tone={lane === "changes" ? "violet" : lane === "reviewed" ? "green" : ""}>
          {lane === "closed" ? p.state : laneLabels[lane]}
        </Badge>
      </div>
      <div className="contribution-meta">
        <span>{p.comments} discussion comments</span>
        <span>{p.reviewComments} inline comments</span>
        <span>Updated {date(p.updatedAt)}</span>
        {age !== null && p.state === "open" && <span>{age}d since last review or opening</span>}
      </div>
      <div className="review-line">
        <ShieldCheck size={15} />
        <span>Commit status: {p.ci ?? "Unavailable"}</span>
        <span>Check runs: {p.checks ?? "Unavailable"}</span>
      </div>
      {!!(p.requestedReviewers?.length || p.requestedTeams?.length) && (
        <p className="muted">Requested reviews: {[...(p.requestedReviewers ?? []), ...(p.requestedTeams ?? [])].join(", ")}</p>
      )}
      <div className="review-tags">
        {p.reviews?.length ? p.reviews.slice(-5).map((r, i) => (
          <Badge key={i}>{r.user}: {r.state.toLowerCase().replaceAll("_", " ")}{r.submittedAt ? ` · ${date(r.submittedAt)}` : ""}</Badge>
        )) : <span className="muted">{p.reviews ? "No submitted reviews" : "Review activity unavailable"}</span>}
      </div>
      {p.detailsError && <p className="warning">{p.detailsError}</p>}
      {onRemove && <button className="text-button" onClick={onRemove} aria-label={`Stop tracking ${p.repo} #${p.number}`}><X size={14}/> Stop tracking</button>}
    </div>
  );
}
function ContributionInbox({ resource, profile, onTrack, onRemove, overview }: {
  resource: Resource<{ items: Contribution[]; failures: string[] }>;
  profile: Profile;
  onTrack: (urls: string[]) => void;
  onRemove: (url: string) => void;
  overview: boolean;
}) {
  const [filter, setFilter] = useState<Lane | "all">("all");
  const [query, setQuery] = useState("");
  const [prUrl, setPrUrl] = useState("");
  const [trackError, setTrackError] = useState("");
  const [discovery, setDiscovery] = useState<Resource<{ urls: string[]; partial: boolean }>>({ loading: false });
  const tracked = new Set(profile.contributions.map(canonicalPullUrl));
  const suggestions = discovery.data?.urls.filter(url => !tracked.has(canonicalPullUrl(url))) ?? [];
  const rows = sortContributions(resource.data?.items ?? []);
  const lanes: Lane[] = ["changes", "waiting", "reviewed", "draft", "unknown", "closed"];
  const visible = rows.filter(p => (overview ? p.state === "open" && !p.draft : filter === "all" || classify(p) === filter) &&
    (overview || `${p.repo} ${p.title} #${p.number}`.toLowerCase().includes(query.toLowerCase())));
  const discover = async () => {
    setDiscovery({ loading: true });
    try { setDiscovery({ loading: false, data: await discoverContributions(profile.username) }); }
    catch (e) { setDiscovery({ loading: false, error: errorMessage(e) }); }
  };
  return <>
    {!overview && <>
      <form className="pr-inbox-toolbar" onSubmit={e => {
        e.preventDefault();
        try {
          const url = canonicalPullUrl(prUrl.trim());
          if (tracked.has(url)) throw new Error("This pull request is already tracked.");
          if (tracked.size >= 15) throw new Error("You can track up to 15 pull requests.");
          onTrack([url]); setPrUrl(""); setTrackError("");
        } catch (e) { setTrackError(errorMessage(e)); }
      }}>
        <div className="search"><GitPullRequest size={14}/><input aria-label="GitHub pull request URL" placeholder="https://github.com/owner/repo/pull/123" value={prUrl} onChange={e => setPrUrl(e.target.value)} required /></div>
        <button type="submit" disabled={tracked.size >= 15}><Plus size={14}/>Track PR</button>
      </form>
      {trackError && <p className="notice warning" role="status">{trackError}</p>}
      <div className="pr-inbox-toolbar">
        <div className="search"><Search size={14}/><input aria-label="Search tracked pull requests" placeholder="Search PRs…" value={query} onChange={e => setQuery(e.target.value)}/></div>
        <button disabled={discovery.loading} onClick={discover}><Search size={14}/>{discovery.loading ? "Discovering…" : "Discover my open PRs"}</button>
      </div>
      {discovery.error && <p className="notice warning" role="status">{discovery.error}</p>}
      {discovery.data && <div className="pr-discovery">
        <div><strong>Discovered public PRs</strong><p className="muted">{suggestions.length} untracked · {tracked.size}/15 tracked{discovery.data.partial && " · limited search results"}</p></div>
        {suggestions.length ? suggestions.map(url => <div className="pr-discovery-row" key={url}>
          <Link href={url}>{url.replace("https://github.com/", "")} <ArrowUpRight size={12}/></Link>
          <button disabled={tracked.size >= 15} onClick={() => onTrack([url])}><Plus size={14}/>Track</button>
        </div>) : <p className="muted">No additional results. Search is limited to the 30 most recently updated public open PRs.</p>}
        {suggestions.length > 1 && <button disabled={tracked.size >= 15} onClick={() => onTrack(suggestions.slice(0, 15 - tracked.size))}>Track up to {Math.min(suggestions.length, Math.max(0,15-tracked.size))}</button>}
      </div>}
      <div className="pr-filters" role="group" aria-label="Filter by review state">
        <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All ({rows.length})</button>
        {lanes.map(lane => <button key={lane} aria-pressed={filter === lane} onClick={() => setFilter(lane)}>{laneLabels[lane]} ({rows.filter(p => classify(p) === lane).length})</button>)}
      </div>
    </>}
    <p className="data-note">Review state is inferred from public reviews and requests, not merge readiness or confirmed ownership of the next action. Oldest review or opening first within each group. Commit statuses and check runs reflect the PR head SHA, not branch protection or merge-queue checks.</p>
    {resource.loading && <p className="notice" role="status">Loading tracked contributions…</p>}
    {resource.error && <p className="notice warning">{resource.error}</p>}
    {visible.slice(0, overview ? 3 : undefined).map(p => <ContributionCard key={p.url} p={p} onRemove={overview ? undefined : () => onRemove(p.url)}/>)}
    {!resource.loading && !visible.length && <Empty icon={GitPullRequest} title={overview ? "No open contributions in this view" : "No matching pull requests"} text={profile.contributions.length ? "Try another filter or refresh unavailable sources." : "Discover public authored PRs or add a URL in Settings."}/>}
    {!!resource.data?.failures.length && <details className="pr-failures"><summary>{resource.data.failures.length} tracked PRs unavailable</summary>
      {resource.data.failures.map(f => <p key={f} className="warning">{f}</p>)}
    </details>}
  </>;
}
function RepoList({
  resource,
  overview = false,
  search = "",
}: {
  resource: Resource<GitHubData>;
  overview?: boolean;
  search?: string;
}) {
  const [page, setPage] = useState(1);
  const repos =
    resource.data?.repos
      .filter((r) =>
        `${r.name} ${r.description ?? ""} ${r.language ?? ""}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      )
      .sort((a, b) => b.stargazers_count - a.stargazers_count) ?? [];
  const current = Math.min(page, Math.max(1, Math.ceil(repos.length / 12))),
    shown = overview
      ? repos.slice(0, 4)
      : repos.slice((current - 1) * 12, current * 12);
  return (
    <SourceState resource={resource} label="GitHub repositories">
      {repos.length ? (
        <>
          <div className={`repo-list ${overview ? "" : "repo-grid"}`}>
            {shown.map((r) => (
              <div className="repo-card" key={r.id}>
                <div className="repo-title">
                  <Code2 size={16} />
                  <Link href={r.html_url}>
                    {r.name}
                    <ArrowUpRight size={13} />
                  </Link>
                  {r.fork && <Badge>Fork</Badge>}
                  {r.archived && <Badge>Archived</Badge>}
                </div>
                <p>{r.description || "No repository description."}</p>
                <div className="repo-meta">
                  <span>
                    <i className={`language ${r.language?.toLowerCase()}`} />
                    {r.language ?? "Other"}
                  </span>
                  <span>
                    <Star size={13} />
                    {count(r.stargazers_count)}
                  </span>
                  <span>
                    <GitFork size={13} />
                    {count(r.forks_count)}
                  </span>
                  <span>{r.open_issues_count} issues + PRs</span>
                  <span>Last push {date(r.pushed_at)}</span>
                </div>
              </div>
            ))}
          </div>
          {!overview && repos.length > 12 && (
            <Pagination
              current={current}
              total={repos.length}
              onChange={setPage}
            />
          )}
          <p className="data-note">
            GitHub · synced {time(resource.updatedAt)} · owned public
            repositories, sorted by stars
          </p>
        </>
      ) : (
        <Empty
          title="No repositories found"
          text="Try a different search or update your GitHub username."
        />
      )}
    </SourceState>
  );
}
function Pagination({
  current,
  total,
  onChange,
}: {
  current: number;
  total: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="pagination">
      <span>
        Showing {(current - 1) * 12 + 1}–{Math.min(current * 12, total)} of{" "}
        {total}
      </span>
      <button disabled={current === 1} onClick={() => onChange(current - 1)}>
        Previous
      </button>
      <button
        disabled={current * 12 >= total}
        onClick={() => onChange(current + 1)}
      >
        Next
      </button>
    </div>
  );
}
function ActivityList({ resource }: { resource: Resource<Activity[]> }) {
  const verbs: Record<string, string> = {
    PushEvent: "Pushed changes to",
    PullRequestEvent: "Pull request activity in",
    IssuesEvent: "Issue activity in",
    CreateEvent: "Created a ref in",
    WatchEvent: "Starred",
    ForkEvent: "Forked",
    IssueCommentEvent: "Commented in",
    PullRequestReviewEvent: "Reviewed a pull request in",
    PullRequestReviewCommentEvent: "Commented on a review in",
    ReleaseEvent: "Release activity in",
  };
  return (
    <SourceState resource={resource} label="Public activity">
      {resource.data?.length ? (
        <div className="activity-list">
          {resource.data.slice(0, 6).map((a) => (
            <div className="activity-item" key={a.id}>
              <span className="activity-dot">
                <GitBranch size={13} />
              </span>
              <div>
                <p>{verbs[a.type] ?? a.type.replace("Event", "")}</p>
                <Link href={`https://github.com/${a.repo.name}`}>
                  {a.repo.name}
                </Link>
              </div>
              <time dateTime={a.created_at}>{date(a.created_at)}</time>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="Quiet on the public feed"
          text="Recent public GitHub events will appear here."
        />
      )}
    </SourceState>
  );
}
function Settings({
  profile,
  onSave,
}: {
  profile: Profile;
  onSave: (p: Profile) => void;
}) {
  const [draft, setDraft] = useState(profile),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  const [text, setText] = useState({
    npm: profile.npm.join("\n"),
    crates: profile.crates.join("\n"),
    contributions: profile.contributions.join("\n"),
    interests: profile.interests.join(", "),
  });
  const apply = (e: FormEvent) => {
    e.preventDefault();
    try {
      onSave(
        validateProfile({
          ...draft,
          npm: split(text.npm),
          crates: split(text.crates),
          contributions: split(text.contributions),
          interests: split(text.interests),
        }),
      );
      setSaved(true);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
      setSaved(false);
    }
  };
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(profile, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "signal-profile.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <Panel
        title="Make Signal yours"
        eyebrow="YOUR WORKSPACE"
        action={<Badge>Session configuration</Badge>}
      >
        <form className="settings-form" onSubmit={apply}>
          <div className="form-intro">
            <h3>Developer profile</h3>
            <p>
              Changes apply to this session. Export your profile to reuse it
              later.
            </p>
          </div>
          <label>
            GitHub username
            <input
              required
              value={draft.username}
              onChange={(e) => {
                setDraft({ ...draft, username: e.target.value.trim() });
                setSaved(false);
              }}
            />
          </label>
          <div className="form-grid">
            {(["npm", "crates"] as const).map((key) => (
              <label key={key}>
                {key === "npm" ? "npm packages" : "Rust crates"}
                <span className="field-help">One package per line</span>
                <textarea
                  rows={4}
                  value={text[key]}
                  onChange={(e) => {
                    setText({ ...text, [key]: e.target.value });
                    setSaved(false);
                  }}
                />
              </label>
            ))}
          </div>
          <label>
            External pull requests
            <span className="field-help">
              One full GitHub pull request URL per line
            </span>
            <textarea
              rows={3}
              value={text.contributions}
              onChange={(e) => {
                setText({ ...text, contributions: e.target.value });
                setSaved(false);
              }}
            />
          </label>
          <label>
            Professional interests
            <span className="field-help">
              Comma-separated; matches use titles and tags
            </span>
            <textarea
              rows={3}
              value={text.interests}
              onChange={(e) => {
                setText({ ...text, interests: e.target.value });
                setSaved(false);
              }}
            />
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={draft.jobsEnabled}
              onChange={(e) => {
                setDraft({ ...draft, jobsEnabled: e.target.checked });
                setSaved(false);
              }}
            />
            Enable public Arbeitnow jobs feed
          </label>
          <p className="muted">
            The feed includes international roles, often in Europe. Check
            eligibility on the original listing.
          </p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button className="primary" type="submit">
              <Check size={15} />
              {saved ? "Changes applied" : "Apply profile"}
            </button>
            <button type="button" onClick={download}>
              <ArrowDownToLine size={15} />
              Export applied profile
            </button>
            <button type="button" onClick={() => upload.current?.click()}>
              <FileJson size={15} />
              Import profile
            </button>
          </div>
          <input
            ref={upload}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                if (file.size > 50_000)
                  throw new Error("Profile files must be smaller than 50 KB.");
                const imported = validateProfile(JSON.parse(await file.text()));
                setDraft(imported);
                setText({
                  npm: imported.npm.join("\n"),
                  crates: imported.crates.join("\n"),
                  contributions: imported.contributions.join("\n"),
                  interests: imported.interests.join(", "),
                });
                setSaved(false);
                setError("");
              } catch (e) {
                setError(errorMessage(e));
              }
            }}
          />
        </form>
      </Panel>
      <Panel title="Sources & privacy">
        <div className="privacy-grid">
          <div>
            <ShieldCheck size={22} />
            <h3>Public data only</h3>
            <p>
              No API key is needed. Source data is cached in memory for five
              minutes.
            </p>
          </div>
          <div>
            <Layers size={22} />
            <h3>You control your profile</h3>
            <p>
              Configuration lives in React state. Reloading resets it; export
              and import a JSON profile to keep your choices.
            </p>
          </div>
        </div>
      </Panel>
    </>
  );
}
function Radar({
  jobs,
  profile,
  onSettings,
  custom,
  setCustom,
}: {
  jobs: Resource<Opportunity[]>;
  profile: Profile;
  onSettings: () => void;
  custom: Opportunity[];
  setCustom: (items: Opportunity[]) => void;
}) {
  const [category, setCategory] = useState<Category>("All"),
    [query, setQuery] = useState(""),
    [matchesOnly, setMatchesOnly] = useState(true),
    [remoteOnly, setRemoteOnly] = useState(false);
  const [showForm, setShowForm] = useState(false),
    [error, setError] = useState(""),
    [page, setPage] = useState(1);
  const items = [...(jobs.data ?? []), ...custom]
    .map((item) => ({ item, matches: relevance(item, profile.interests) }))
    .filter(
      ({ item, matches }) =>
        (category === "All" || category === item.category) &&
        (!remoteOnly || item.remote) &&
        (!matchesOnly || matches.length > 0) &&
        `${item.title} ${item.company} ${item.tags.join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) => b.matches.length - a.matches.length);
  const current = Math.min(page, Math.max(1, Math.ceil(items.length / 12)));
  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      url = safeUrl(String(form.get("url")));
    if (!url) {
      setError("Use a complete HTTPS source URL.");
      return;
    }
    setCustom([
      ...custom,
      {
        id: crypto.randomUUID(),
        title: String(form.get("title")).trim(),
        company: "Added by you",
        url,
        category: String(form.get("category")) as Category,
        tags: split(String(form.get("tags"))),
        source: "User-supplied · not independently verified",
        location: "See source",
        remote: false,
        eligibility:
          String(form.get("eligibility")).trim() ||
          "Not specified; check the source.",
        publishedAt: new Date().toISOString(),
        deadline: String(form.get("deadline") ?? "") || undefined,
      },
    ]);
    setShowForm(false);
    setMatchesOnly(false);
    setRemoteOnly(false);
    setQuery("");
    setPage(1);
    setCategory(String(form.get("category")) as Category);
    setError("");
  };
  return (
    <>
      <div className="radar-intro">
        <div>
          <Badge tone="violet">
            <Radio size={12} />
            LIVE DISCOVERY
          </Badge>
          <h2>Good work opens doors.</h2>
          <p>Find your next move, grounded in what you build.</p>
        </div>
        <button className="primary" onClick={() => setShowForm(!showForm)}>
          <Plus size={15} />
          Add a source record
        </button>
      </div>
      {showForm && (
        <Panel
          title="Track an opportunity"
          action={
            <button
              className="icon-button"
              aria-label="Close opportunity form"
              onClick={() => setShowForm(false)}
            >
              <X size={16} />
            </button>
          }
        >
          <form className="settings-form" onSubmit={add}>
            <div className="form-grid">
              <label>
                Title
                <input name="title" required maxLength={180} />
              </label>
              <label>
                Category
                <select name="category">
                  {CATEGORIES.filter((c) => c !== "All").map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Original source URL
              <input name="url" type="url" required placeholder="https://…" />
            </label>
            <div className="form-grid">
              <label>
                Tags
                <input name="tags" placeholder="Rust, backend, cloud" />
              </label>
              <label>
                Deadline, if stated
                <input name="deadline" type="date" />
              </label>
            </div>
            <label>
              Eligibility from source
              <input
                name="eligibility"
                placeholder="Leave blank if not stated"
              />
            </label>
            <p className="muted">
              Records stay in this session and are labeled user-supplied. Signal
              does not verify user-entered eligibility or deadlines.
            </p>
            {error && <p className="error">{error}</p>}
            <button className="primary">Add to radar</button>
          </form>
        </Panel>
      )}
      <div className="radar-controls">
        <div className="search">
          <Search size={15} />
          <input
            aria-label="Search opportunities"
            placeholder="Search opportunities…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <label className="check-label">
          <input
            type="checkbox"
            checked={matchesOnly}
            onChange={(e) => {
              setMatchesOnly(e.target.checked);
              setPage(1);
            }}
          />
          Matches my interests
        </label>
        <label className="check-label">
          <input
            type="checkbox"
            checked={remoteOnly}
            onChange={(e) => {
              setRemoteOnly(e.target.checked);
              setPage(1);
            }}
          />
          Remote only
        </label>
      </div>
      <div className="filter-tabs">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            className={category === c ? "active" : ""}
            onClick={() => {
              setCategory(c);
              setPage(1);
            }}
          >
            {c}
          </button>
        ))}
      </div>
      {(jobs.loading || jobs.error) && (
        <SourceState resource={jobs} label="Arbeitnow jobs">
          {null}
        </SourceState>
      )}
      {!profile.jobsEnabled && (
        <p className="notice">
          The jobs feed is disabled.{" "}
          <button className="text-button" onClick={onSettings}>
            Enable in Settings
          </button>
        </p>
      )}
      <div className="feed-summary">
        <span>
          {count(items.length)} {matchesOnly ? "matching" : ""} opportunities ·
          first page of the source feed
        </span>
        <span>Last synced {time(jobs.updatedAt)}</span>
      </div>
      {items.length ? (
        <div className="opportunity-grid">
          {items
            .slice((current - 1) * 12, current * 12)
            .map(({ item, matches }) => (
              <article className="opportunity" key={item.id}>
                <div className="opportunity-top">
                  <Badge>{item.category}</Badge>
                  {item.remote && (
                    <span className="remote">
                      <i />
                      Remote
                    </span>
                  )}
                </div>
                <h3>
                  <Link href={item.url}>
                    {item.title}
                    <ArrowUpRight size={16} />
                  </Link>
                </h3>
                <p className="muted">
                  {item.company} · {item.location}
                </p>
                <div className="opportunity-tags">
                  {item.tags.slice(0, 4).map((t) => (
                    <Badge key={t}>{t}</Badge>
                  ))}
                </div>
                {matches.length > 0 && (
                  <p className="match">
                    <Target size={14} />
                    Matches your interests: {matches.join(", ")}
                  </p>
                )}
                <p className="eligibility">{item.eligibility}</p>
                <div className="opportunity-foot">
                  <Link href={item.url}>
                    {item.source}
                    <ExternalLink size={11} />
                  </Link>
                  <span>
                    {item.deadline
                      ? `Deadline ${date(item.deadline)}`
                      : "Deadline not supplied"}
                  </span>
                </div>
              </article>
            ))}
        </div>
      ) : (
        !jobs.loading && (
          <Panel title="Your radar">
            <Empty
              icon={Compass}
              title="No opportunities in this view"
              text="Try another category or turn off interest matching. Add a real source record for CFPs, grants, credits or hackathons; no offers are invented."
              action={
                <button
                  onClick={() => {
                    setShowForm(true);
                    setMatchesOnly(false);
                  }}
                >
                  <Plus size={15} />
                  Track an opportunity
                </button>
              }
            />
          </Panel>
        )
      )}
      {items.length > 12 && (
        <Pagination current={current} total={items.length} onChange={setPage} />
      )}
      <p className="data-note">
        Jobs supplied by <Link href="https://www.arbeitnow.com">Arbeitnow</Link>
        . Matching uses interest keywords, not AI. Confirm listing availability,
        eligibility and deadlines at the source.
      </p>
    </>
  );
}

export default function App() {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE),
    [page, setPage] = useState<Page>("Overview"),
    [generation, setGeneration] = useState(0),
    [menu, setMenu] = useState(false);
  const [repoSearch, setRepoSearch] = useState(""),
    [chartFilter, setChartFilter] = useState("All packages"),
    [packages, setPackages] = useState<Record<string, Resource<PackageData>>>(
      {},
    ),
    [notice, setNotice] = useState("");
  const [customOpportunities, setCustomOpportunities] = useState<Opportunity[]>(
    [],
  );
  const [intelligenceVisited, setIntelligenceVisited] = useState(false);
  const window = useMemo(() => downloadWindow(), [generation]);
  const github = useResource(`${profile.username}:${generation}`, () =>
      loadGitHub(profile.username),
    ),
    activity = useResource(`${profile.username}:${generation}`, () =>
      loadActivity(profile.username),
    ),
    jobs = useResource(`jobs:${profile.jobsEnabled}:${generation}`, () =>
      profile.jobsEnabled ? loadJobs() : Promise.resolve([]),
    );
  const keys = [
      ...profile.npm.map((n) => `npm:${n}`),
      ...profile.crates.map((n) => `crates.io:${n}`),
    ],
    resources = keys.map((k) => packages[k]),
    loaded = resources.flatMap((r) => (r?.data ? [r.data] : [])),
    pendingPackages = resources.filter((r) => !r || r.loading).length;
  const total = loaded.reduce((s, p) => s + p.total, 0),
    npmTotal = loaded
      .filter((p) => p.ecosystem === "npm")
      .reduce((s, p) => s + p.total, 0),
    cratesTotal = loaded
      .filter((p) => p.ecosystem === "crates.io")
      .reduce((s, p) => s + p.total, 0);
  const series = combineDays(
      loaded
        .filter(
          (p) => chartFilter === "All packages" || p.ecosystem === chartFilter,
        )
        .map((p) => p.days),
    ),
    fullDays: Day[] = [];
  if (series.length) {
    const map = new Map(series.map((d) => [d.day, d.downloads]));
    for (let i = 0; i < 30; i++) {
      const d = new Date(`${window.start}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      const day = d.toISOString().slice(0, 10);
      fullDays.push({ day, downloads: map.get(day) ?? 0 });
    }
  }
  const navigate = (next: Page) => {
    if (next === "Intelligence") setIntelligenceVisited(true);
    setPage(next);
    setMenu(false);
    globalThis.window.scrollTo({ top: 0 });
  };
  const updatePackage = useMemo(
    () => (key: string, value: Resource<PackageData>) =>
      setPackages((previous) =>
        previous[key] === value ? previous : { ...previous, [key]: value },
      ),
    [],
  );
  const refresh = () => {
    resetCache();
    setPackages({});
    setGeneration((g) => g + 1);
    setNotice("Refreshing public sources. API rate limits still apply.");
  };
  const milestone =
    total < 1000
      ? 1000
      : total < 10000
        ? 10000
        : total < 100000
          ? 100000
          : total < 1000000
            ? 1000000
            : Math.ceil((total + 1) / 1000000) * 1000000;
  const contributionSnapshot = useResource(
    `snapshot-prs:${profile.contributions.join("|")}:${generation}`,
    async () => {
      const results: PromiseSettledResult<Contribution>[] = [];
      for (let i = 0; i < profile.contributions.length; i += 3) {
        results.push(...await Promise.allSettled(profile.contributions.slice(i, i + 3).map(loadContribution)));
      }
      return {
        items: results.flatMap((r) =>
          r.status === "fulfilled" ? [r.value] : [],
        ),
        failures: results.flatMap((r, i) =>
          r.status === "rejected"
            ? [`${profile.contributions[i]}: ${errorMessage(r.reason)}`]
            : [],
        ),
      };
    },
  );
  const developerSnapshot = buildSnapshot({
    profile,
    window,
    github,
    activity,
    packages,
    jobs,
    custom: customOpportunities,
    contributions: contributionSnapshot,
  });
  const analytics = page === "Overview" || page === "Open Source";
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className={`sidebar ${menu ? "is-open" : ""}`}>
        <button
          className="brand"
          onClick={() => navigate("Overview")}
          aria-label="Signal home"
        >
          <span className="brand-mark">
            <Radio size={21} />
          </span>
          <span>
            signal<span className="brand-period">.</span>
          </span>
          <Badge>PERSONAL</Badge>
        </button>
        <div className="workspace">
          <span className="workspace-avatar">
            {profile.username.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <strong>Builder workspace</strong>
            <span>Personal intelligence</span>
          </div>
          <ChevronRight size={14} />
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {NAV.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={page === name ? "selected" : ""}
              onClick={() => navigate(name)}
              aria-current={page === name ? "page" : undefined}
            >
              <Icon size={17} />
              <span>{name}</span>
              {name === "Intelligence" && <span className="nav-new">AI</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="engine-label">
            <span className="status-dot" />
            Public source monitoring
          </div>
          <p>Built for the way you build.</p>
          <Link
            href={`https://github.com/${profile.username}`}
            className="sidebar-profile"
          >
            <span className="profile-avatar">
              <Github size={18} />
            </span>
            <div>
              <strong>{profile.username}</strong>
              <span>View GitHub profile</span>
            </div>
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Toggle navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Menu size={19} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{page}</strong>
          </div>
          <div className="topbar-right">
            <Badge tone="green">
              <span className="status-dot" />
              Live public data
            </Badge>
            <button
              className="icon-button"
              aria-label="Open intelligence"
              onClick={() => navigate("Intelligence")}
            >
              <Bell size={17} />
            </button>
            <span className="top-avatar">
              {profile.username.slice(0, 2).toUpperCase()}
            </span>
          </div>
        </header>
        <main id="main">
          <div className="page-header">
            <div>
              <p className="eyebrow">
                YOUR IMPACT. YOUR OPPORTUNITIES. YOUR NEXT MOVE.
              </p>
              <h1>
                {page === "Overview" ? "Your builder overview" : page}
                <span className="title-dot">.</span>
              </h1>
              <p>
                {page === "Overview"
                  ? "The work you put into the world, brought into focus."
                  : page === "Open Source"
                    ? "Understand the reach of what you ship."
                    : page === "Contributions"
                      ? "Keep an eye on the changes you put into the world."
                      : page === "Settings"
                        ? "Choose what matters. Signal follows your lead."
                        : page === "Intelligence"
                          ? "Turn your public footprint into your next move."
                          : "Connect your experience with what comes next."}
              </p>
            </div>
            <div className="header-actions">
              <button
                onClick={refresh}
                disabled={github.loading || (analytics && pendingPackages > 0)}
              >
                <RefreshCw size={14} className={github.loading ? "spin" : ""} />
                Refresh
              </button>
              <button
                className="primary"
                onClick={() =>
                  navigate(
                    page === "Intelligence" ? "Settings" : "Intelligence",
                  )
                }
              >
                <Sparkles size={15} />
                {page === "Intelligence" ? "Configure sources" : "Intelligence"}
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
          {notice && (
            <div className="notice" role="status">
              {notice}
              <button
                className="icon-button"
                aria-label="Dismiss notification"
                onClick={() => setNotice("")}
              >
                <X size={14} />
              </button>
            </div>
          )}
          {analytics && (
            <>
              <div className="metric-grid">
                <Stat
                  icon={Download}
                  label="Package downloads"
                  loading={pendingPackages > 0 && !loaded.length}
                  value={loaded.length ? compact(total) : "—"}
                  detail={`${loaded.length}/${keys.length} sources · last 30 complete UTC days`}
                />
                <Stat
                  icon={Star}
                  label="Repository stars"
                  loading={github.loading}
                  value={github.data ? count(github.data.stars) : "—"}
                  detail={
                    github.data
                      ? `Across ${github.data.repos.length} owned public repositories`
                      : "GitHub source unavailable"
                  }
                />
                <Stat
                  icon={Circle}
                  label="Open issues"
                  loading={github.loading}
                  value={
                    github.data && !github.data.countsError
                      ? count(github.data.issues)
                      : "—"
                  }
                  detail="Owned repositories · excludes pull requests"
                />
                <Stat
                  icon={GitPullRequest}
                  label="Incoming pull requests"
                  loading={github.loading}
                  value={
                    github.data && !github.data.countsError
                      ? count(github.data.prs)
                      : "—"
                  }
                  detail="Open PRs across owned repositories"
                  tone="violet"
                />
              </div>
              {github.error && (
                <div className="notice warning">
                  <Github size={15} />
                  <span>
                    GitHub: {github.error} Package analytics remain available.
                  </span>
                  <Link href={`https://github.com/${profile.username}`}>
                    View profile <ArrowUpRight size={13} />
                  </Link>
                </div>
              )}
              {github.data?.countsError && (
                <p className="notice warning">
                  Issue and PR counts unavailable: {github.data.countsError}
                </p>
              )}
              <div className="overview-grid">
                <Panel
                  title="Your open-source reach"
                  eyebrow="PACKAGE ANALYTICS"
                  className="reach-panel"
                  action={
                    <div className="segmented" aria-label="Download ecosystem">
                      {["All packages", "npm", "crates.io"].map((f) => (
                        <button
                          className={chartFilter === f ? "active" : ""}
                          key={f}
                          onClick={() => setChartFilter(f)}
                        >
                          {f === "crates.io" ? "Rust" : f}
                        </button>
                      ))}
                    </div>
                  }
                >
                  <div className="reach-value">
                    <strong>
                      {fullDays.length
                        ? count(fullDays.reduce((s, d) => s + d.downloads, 0))
                        : "—"}
                    </strong>
                    <Badge>
                      {date(window.start)} – {date(window.end)}
                    </Badge>
                  </div>
                  <p className="muted reach-description">
                    Package downloads, not unique users.
                    {loaded.length < keys.length &&
                      ` Partial total: ${loaded.length} of ${keys.length} sources loaded.`}
                  </p>
                  {pendingPackages && !loaded.length ? (
                    <div className="chart-loading">
                      <div className="skeleton" />
                      <span>Loading package history…</span>
                    </div>
                  ) : (
                    <Chart days={fullDays} />
                  )}
                  <div className="ecosystem-legend">
                    <span>
                      <i className="legend-dot npm" />
                      npm{" "}
                      <strong>
                        {loaded.some((p) => p.ecosystem === "npm")
                          ? count(npmTotal)
                          : "—"}
                      </strong>
                    </span>
                    <span>
                      <i className="legend-dot rust" />
                      Rust crates{" "}
                      <strong>
                        {loaded.some((p) => p.ecosystem === "crates.io")
                          ? count(cratesTotal)
                          : "—"}
                      </strong>
                    </span>
                    <span className="muted">UTC · daily downloads</span>
                  </div>
                </Panel>
                <Panel
                  title="What’s next?"
                  eyebrow="YOUR NEXT MOVE"
                  className="next-panel"
                >
                  <span className="next-orbit">
                    <Compass size={30} />
                  </span>
                  <h3>
                    Your work is a signal.
                    <br />
                    Make it count.
                  </h3>
                  <p>
                    Connect your open-source footprint with opportunities that
                    match your interests.
                  </p>
                  <div className="next-tags">
                    {profile.interests.slice(0, 3).map((t) => (
                      <Badge key={t}>{t}</Badge>
                    ))}
                  </div>
                  <button
                    className="primary"
                    onClick={() => navigate("Opportunity Radar")}
                  >
                    Explore your radar
                    <ArrowUpRight size={15} />
                  </button>
                  <span className="next-footnote">
                    <ShieldCheck size={12} />
                    Real sources. Clear evidence.
                  </span>
                </Panel>
              </div>
            </>
          )}
          <div className={page === "Overview" ? "content-grid" : ""}>
            <div className={analytics ? "" : "hidden"}>
              <Panel
                title="Package performance"
                eyebrow="ECOSYSTEMS"
                action={<Badge>{keys.length} tracked</Badge>}
              >
                <div className="package-list">
                  {profile.npm.map((name) => (
                    <PackageRow
                      key={`npm:${name}:${generation}`}
                      name={name}
                      ecosystem="npm"
                      window={window}
                      generation={generation}
                      onResult={updatePackage}
                    />
                  ))}
                  {profile.crates.map((name) => (
                    <PackageRow
                      key={`crates.io:${name}:${generation}`}
                      name={name}
                      ecosystem="crates.io"
                      window={window}
                      generation={generation}
                      onResult={updatePackage}
                    />
                  ))}
                  {!keys.length && (
                    <Empty
                      title="Track your first package"
                      text="Add npm packages or Rust crates in Settings."
                      action={
                        <button onClick={() => navigate("Settings")}>
                          Configure packages
                        </button>
                      }
                    />
                  )}
                </div>
                <p className="data-note">
                  Same 30-day UTC window for both ecosystems. Rust totals
                  include downloads across crate versions. Missing sources are
                  excluded.
                </p>
              </Panel>
            </div>
            {page === "Overview" && (
              <div className="right-stack">
                <Panel
                  title="Next adoption milestone"
                  action={<Target size={16} className="muted" />}
                >
                  <div className="milestone-label">
                    <strong>{loaded.length ? compact(total) : "—"}</strong>
                    <span>/ {compact(milestone)} downloads</span>
                  </div>
                  <div className="progress-track">
                    <span
                      style={{
                        width: `${Math.min((total / milestone) * 100, 100)}%`,
                      }}
                    />
                  </div>
                  <p className="muted">
                    {loaded.length
                      ? `${count(Math.max(milestone - total, 0))} to your next 30-day milestone`
                      : "Sync package sources to track progress."}
                    {loaded.length < keys.length && " · partial data"}
                  </p>
                  <div className="milestone-foot">
                    <Zap size={14} />
                    <span>Built one download at a time.</span>
                  </div>
                </Panel>
                <Panel
                  title="Recent activity"
                  action={
                    <Link
                      href={`https://github.com/${profile.username}`}
                      className="text-link"
                    >
                      GitHub
                      <ArrowUpRight size={13} />
                    </Link>
                  }
                >
                  <ActivityList resource={activity} />
                </Panel>
              </div>
            )}
          </div>
          {analytics && (
            <Panel
              title={
                page === "Overview"
                  ? "Repositories in focus"
                  : "Your repositories"
              }
              eyebrow="GITHUB"
              action={
                page === "Overview" ? (
                  <button
                    className="text-button"
                    onClick={() => navigate("Open Source")}
                  >
                    View all
                    <ArrowRight size={14} />
                  </button>
                ) : (
                  <div className="search">
                    <Search size={14} />
                    <input
                      aria-label="Search repositories"
                      placeholder="Search repositories…"
                      value={repoSearch}
                      onChange={(e) => setRepoSearch(e.target.value)}
                    />
                  </div>
                )
              }
            >
              <RepoList
                resource={github}
                overview={page === "Overview"}
                search={page === "Open Source" ? repoSearch : ""}
              />
            </Panel>
          )}
          {(page === "Overview" || page === "Contributions") && (
            <Panel
              title={page === "Overview" ? "Contribution inbox" : "Tracked pull requests"}
              eyebrow="EXTERNAL CONTRIBUTIONS"
              action={
                page === "Overview" ? (
                  <button
                    className="text-button"
                    onClick={() => navigate("Contributions")}
                  >
                    View contributions
                    <ArrowRight size={14} />
                  </button>
                ) : (
                  <button onClick={() => navigate("Settings")}>
                    <Plus size={14} />
                    Track a pull request
                  </button>
                )
              }
            >
              <ContributionInbox
                key={profile.username}
                resource={contributionSnapshot}
                profile={profile}
                overview={page === "Overview"}
                onRemove={url => setProfile(previous => ({
                  ...previous,
                  contributions: previous.contributions.filter(existing => canonicalPullUrl(existing) !== canonicalPullUrl(url)),
                }))}
                onTrack={urls => setProfile(previous => validateProfile({
                  ...previous,
                  contributions: [...new Set([...previous.contributions, ...urls].map(canonicalPullUrl))].slice(0, 15),
                }))}
              />
            </Panel>
          )}
          {page === "Contributions" && (
            <Panel title="Your public activity">
              <ActivityList resource={activity} />
            </Panel>
          )}
          {page === "Opportunity Radar" && (
            <Radar
              jobs={jobs}
              profile={profile}
              custom={customOpportunities}
              setCustom={setCustomOpportunities}
              onSettings={() => navigate("Settings")}
            />
          )}
          <div className={page === "Intelligence" ? "" : "hidden"}>
            {intelligenceVisited && (
              <Suspense
                fallback={
                  <p className="notice" role="status">
                    Loading the intelligence workspace…
                  </p>
                }
              >
                <IntelligencePage
                  key={profile.username}
                  snapshot={developerSnapshot}
                  active={page === "Intelligence"}
                />
              </Suspense>
            )}
          </div>
          {page === "Settings" && (
            <Settings
              profile={profile}
              onSave={(next) => {
                setProfile(next);
                setNotice(
                  "Profile applied to this session. Export it in Settings to keep a copy.",
                );
                setPackages({});
                setGeneration((g) => g + 1);
              }}
            />
          )}
          <footer>
            <div>
              <Radio size={14} />
              <strong>signal.</strong>
              <span>Intelligence for builders</span>
            </div>
            <p>
              Built with OpenAI Codex · sessions tracked by Entire · hosted on
              UiPath Coded Apps
            </p>
            <span>Public APIs · 5 min cache</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
