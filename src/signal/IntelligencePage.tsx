import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileJson,
  GitBranch,
  Layers,
  Loader2,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TriangleAlert,
} from "lucide-react";
import { useAuth } from "../uipath/auth";
import {
  getBriefing,
  intelligenceConfig,
  listBriefings,
  portalUrl,
  readIntelligence,
  startIntelligence,
} from "../uipath/intelligence";
import { PendingIntelligenceError } from "./run-job";
import type { JobReceipt } from "./run-job";
import type { Briefing, DeveloperSnapshot, Finding } from "./intelligence";
import { errorMessage, safeUrl } from "./api";
import "./intelligence.css";

const stamp = (value: string) =>
  new Date(value).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
function SourceLink({
  url,
  children,
}: {
  url: string;
  children: React.ReactNode;
}) {
  return safeUrl(url) ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={12} />
    </a>
  ) : (
    <span>{children}</span>
  );
}
function Citations({ ids, briefing }: { ids: string[]; briefing: Briefing }) {
  return (
    <div className="briefing-citations">
      {ids.map((id) => {
        const source = briefing.evidence.find((e) => e.id === id);
        return (
          source && (
            <SourceLink key={id} url={source.url}>
              <span title={source.text}>{id}</span>
            </SourceLink>
          )
        );
      })}
    </div>
  );
}
function Findings({
  title,
  items,
  briefing,
}: {
  title: string;
  items: (Finding & { priority?: string })[];
  briefing: Briefing;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        <span className="badge">{items.length}</span>
      </div>
      {items.length ? (
        items.map((item, i) => (
          <article className="briefing-finding" key={i}>
            <div className="finding-number">
              {String(i + 1).padStart(2, "0")}
            </div>
            <div>
              <h3>
                {item.title}
                {item.priority && (
                  <span
                    className={`badge ${item.priority === "High" ? "violet" : ""}`}
                  >
                    {item.priority}
                  </span>
                )}
              </h3>
              <p>{item.detail}</p>
              <Citations ids={item.evidenceIds} briefing={briefing} />
            </div>
          </article>
        ))
      ) : (
        <p className="briefing-empty">
          No evidence-backed findings in this section.
        </p>
      )}
    </section>
  );
}
export function BriefingResult({
  briefing,
  recordId,
}: {
  briefing: Briefing;
  recordId: string;
}) {
  return (
    <>
      <section className="panel executive-briefing">
        <div className="panel-head">
          <div>
            <p className="eyebrow">EXECUTIVE BRIEFING</p>
            <h2>A signal worth acting on.</h2>
          </div>
          <span className="badge green">
            <CheckCircle2 size={11} />
            Saved
          </span>
        </div>
        <p className="executive-copy">{briefing.executiveBriefing}</p>
        <div className="briefing-receipt">
          <span>
            <Clock3 size={12} />
            {stamp(briefing.generatedAt)}
          </span>
          <span>
            <Radio size={12} />
            {briefing.model}
          </span>
          <span>
            <Layers size={12} />
            Record {recordId}
          </span>
        </div>
      </section>
      <div className="briefing-columns">
        <Findings
          title="Prioritized next actions"
          items={briefing.actions}
          briefing={briefing}
        />
        <Findings
          title="Adoption & milestones"
          items={briefing.milestones}
          briefing={briefing}
        />
      </div>
      <section className="panel">
        <div className="panel-head">
          <h2>Opportunities connected to your work</h2>
          <span className="badge">
            {briefing.opportunities.length} grounded matches
          </span>
        </div>
        {briefing.opportunities.length ? (
          briefing.opportunities.map((o) => (
            <article className="briefing-opportunity" key={o.id}>
              <div>
                <span className="badge violet">{o.category}</span>
                <h3>
                  <SourceLink url={o.url}>{o.title}</SourceLink>
                </h3>
                <p>{o.explanation}</p>
                <Citations ids={o.evidenceIds} briefing={briefing} />
              </div>
              <div className="opportunity-context">
                <p>{o.source}</p>
                <p>{o.eligibility}</p>
                <p>Deadline: {o.deadline ?? "not supplied"}</p>
              </div>
            </article>
          ))
        ) : (
          <p className="briefing-empty">
            The agent found no matches supported by the supplied developer
            evidence. No offers were invented.
          </p>
        )}
      </section>
      <details className="panel evidence-details">
        <summary>
          <ShieldCheck size={15} />
          Evidence & limitations
          <span>{briefing.evidence.length} citations</span>
        </summary>
        <div className="briefing-limitations">
          <h3>What this briefing cannot establish</h3>
          <ul>
            {briefing.limitations.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
          <p>
            Snapshot captured {stamp(briefing.capturedAt)}. The report reflects
            that snapshot, not later source changes.
          </p>
        </div>
        <div className="evidence-list">
          {briefing.evidence.map((e) => (
            <article key={e.id}>
              <span className="badge">{e.id}</span>
              <p>{e.text}</p>
              <SourceLink url={e.url}>Original source</SourceLink>
            </article>
          ))}
        </div>
      </details>
    </>
  );
}

export default function IntelligencePage({
  snapshot,
  active,
}: {
  snapshot: DeveloperSnapshot;
  active: boolean;
}) {
  const auth = useAuth();
  const [briefing, setBriefing] = useState<Briefing | null>(null),
    [recordId, setRecordId] = useState(""),
    [job, setJob] = useState<JobReceipt | null>(null);
  const [busy, setBusy] = useState(false),
    [stage, setStage] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<
      Awaited<ReturnType<typeof listBriefings>>["items"]
    >([]),
    [historyBusy, setHistoryBusy] = useState(false),
    [historyError, setHistoryError] = useState(""),
    [cursor, setCursor] = useState<{ value: string } | undefined>();
  const lock = useRef(false),
    mounted = useRef(true),
    jobRef = useRef<JobReceipt | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const loadHistory = async (append = false) => {
    if (!auth.sdk || !auth.isAuthenticated) return;
    setHistoryBusy(true);
    setHistoryError("");
    try {
      const page = await listBriefings(
        auth.sdk,
        snapshot.profile.username,
        append ? cursor : undefined,
      );
      if (mounted.current) {
        setHistory((old) => (append ? [...old, ...page.items] : page.items));
        setCursor(page.nextCursor);
      }
    } catch (e) {
      if (mounted.current) setHistoryError(errorMessage(e));
    } finally {
      if (mounted.current) setHistoryBusy(false);
    }
  };
  useEffect(() => {
    if (active && auth.isAuthenticated) void loadHistory();
  }, [active, auth.isAuthenticated, snapshot.profile.username]);
  const generate = async (resume = false) => {
    if (lock.current || !auth.sdk || !auth.isAuthenticated) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setPending(false);
    try {
      let receipt = resume ? job : null;
      if (!receipt) {
        setJob(null);
        jobRef.current = null;
        setStage("Starting SignalBriefing in UiPath…");
        receipt = await startIntelligence(auth.sdk, snapshot, (value) => {
          jobRef.current = value;
          if (mounted.current) setJob(value);
        });
      }
      const result = await readIntelligence(auth.sdk, receipt, (state) => {
        if (jobRef.current) jobRef.current = { ...jobRef.current, state };
        if (mounted.current)
          setStage(
            state === "Successful"
              ? "Loading the saved briefing…"
              : `UiPath job: ${state}. Analyzing evidence and saving the report…`,
          );
      });
      if (mounted.current) {
        setBriefing(result.briefing);
        setRecordId(result.recordId);
        setStage("Saved to UiPath Data Fabric");
        setJob({ ...receipt, state: "Successful" });
        void loadHistory();
      }
    } catch (e) {
      if (mounted.current) {
        setError(errorMessage(e));
        if (e instanceof PendingIntelligenceError) {
          setJob(e.job);
          setPending(true);
        } else if (
          jobRef.current &&
          !["Faulted", "Stopped", "Cancelled"].includes(jobRef.current.state)
        ) {
          setJob(jobRef.current);
          setPending(true);
        }
      }
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const openHistory = async (id: string) => {
    if (!auth.sdk) return;
    setHistoryBusy(true);
    setHistoryError("");
    try {
      const result = await getBriefing(auth.sdk, id);
      if (result.briefing.username !== snapshot.profile.username)
        throw new Error("This briefing belongs to another profile.");
      setBriefing(result.briefing);
      setRecordId(result.recordId);
      setJob(null);
      setError("");
      setStage("Loaded from UiPath Data Fabric");
    } catch (e) {
      setHistoryError(errorMessage(e));
    } finally {
      setHistoryBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2));
      setCopied(true);
    } catch {
      setError("Clipboard access was denied by the browser.");
    }
  };
  return (
    <div className="signal-intelligence">
      <section className="intelligence-command panel">
        <div>
          <p className="eyebrow">UIPATH INTELLIGENCE ENGINE</p>
          <h2>Your work, with a point of view.</h2>
          <p className="muted">
            A grounded briefing from your live developer snapshot. Every
            successful run is saved to Data Fabric.
          </p>
          <div className="snapshot-chips">
            <span className="badge">
              <Layers size={11} />
              {snapshot.packages.length} packages
            </span>
            <span className={`badge ${snapshot.github ? "green" : ""}`}>
              <GitBranch size={11} />
              {snapshot.github
                ? "GitHub available"
                : "GitHub metrics unavailable"}
            </span>
            <span className="badge">
              <Target size={11} />
              {snapshot.opportunities.length} source opportunities
            </span>
          </div>
        </div>
        <div className="intelligence-command-actions">
          <button
            className="primary"
            disabled={busy || !auth.isAuthenticated || !auth.sdk || pending}
            onClick={() => void generate()}
          >
            {busy ? (
              <Loader2 className="spin" size={16} />
            ) : (
              <Sparkles size={16} />
            )}
            Generate intelligence
          </button>
          {pending && job && (
            <button disabled={busy} onClick={() => void generate(true)}>
              <RefreshCw size={14} />
              Resume checking job
            </button>
          )}
          <button onClick={() => void copy()}>
            {copied ? <Check size={14} /> : <FileJson size={14} />}
            {copied ? "Snapshot copied" : "Copy source snapshot"}
          </button>
        </div>
      </section>
      {!auth.isAuthenticated && (
        <section className="panel">
          <div className="panel-head">
            <h2>Connect your UiPath workspace</h2>
            <span className="badge">Sign-in required</span>
          </div>
          <div className="connection-row">
            <div>
              <p className="muted">
                {auth.error ??
                  "Sign in before starting the SignalBriefing Flow. The public dashboard remains available."}
              </p>
              {!auth.sdk && (
                <p className="muted">
                  Complete the browser OAuth setup in the deployment guide, then
                  restart the dev server.
                </p>
              )}
            </div>
            {auth.sdk && (
              <button
                onClick={() => void auth.login()}
                disabled={auth.isLoading}
              >
                <ShieldCheck size={15} />
                {auth.isLoading ? "Connecting…" : "Sign in with UiPath"}
              </button>
            )}
          </div>
        </section>
      )}
      {busy && (
        <div className="intelligence-progress" role="status">
          <Loader2 className="spin" size={18} />
          <div>
            <strong>{stage}</strong>
            <p>
              Keep this page open. Navigating within Signal keeps the job
              receipt.
            </p>
          </div>
        </div>
      )}
      {error && (
        <div className="intelligence-error" role="alert">
          <TriangleAlert size={17} />
          <div>
            <strong>Intelligence run needs attention</strong>
            <p>{error}</p>
            {job && (
              <p className="mono">
                Job {job.key} · folder {job.folderId}
              </p>
            )}
          </div>
        </div>
      )}
      {briefing ? (
        <BriefingResult briefing={briefing} recordId={recordId} />
      ) : (
        !busy && (
          <section className="panel intelligence-empty">
            <div className="intelligence-logo">
              <Sparkles size={28} />
            </div>
            <h2>A clearer picture. A smarter next move.</h2>
            <p>
              Generate an executive briefing, grounded milestones and
              prioritized recommendations from the sources that are available.
              Missing metrics stay missing.
            </p>
            <div>
              <span>
                <CheckCircle2 size={13} />
                Real UiPath inline agent
              </span>
              <span>
                <Layers size={13} />
                Data Fabric persistence
              </span>
            </div>
            <span className="muted">
              No briefing has been generated in this session.
            </span>
          </section>
        )
      )}
      <section className="panel briefing-history">
        <div className="panel-head">
          <div>
            <p className="eyebrow">DATA FABRIC HISTORY</p>
            <h2>Saved briefings</h2>
          </div>
          <button
            disabled={historyBusy || !auth.isAuthenticated}
            onClick={() => void loadHistory()}
          >
            <RefreshCw size={13} />
            Refresh history
          </button>
        </div>
        {historyError && (
          <p className="history-error" role="status">
            {historyError}
          </p>
        )}
        {!auth.isAuthenticated ? (
          <p className="briefing-empty">
            Sign in to read persisted briefings for {snapshot.profile.username}.
          </p>
        ) : history.length ? (
          history.map((row) => (
            <button
              className="history-item"
              key={row.id}
              onClick={() => void openHistory(row.id)}
              disabled={historyBusy}
            >
              <div>
                <strong>{stamp(row.generatedAt)}</strong>
                <p>{row.summary}</p>
              </div>
              <ArrowUpRight size={15} />
            </button>
          ))
        ) : (
          <p className="briefing-empty">
            {historyBusy
              ? "Loading saved briefings…"
              : "No saved briefings loaded yet."}
          </p>
        )}
        {cursor && (
          <button
            className="history-more"
            disabled={historyBusy}
            onClick={() => void loadHistory(true)}
          >
            Load next 10
          </button>
        )}
      </section>
      <section className="panel traceability-panel">
        <div className="panel-head">
          <h2>Show the automation behind the insight</h2>
          <SourceLink url={portalUrl}>Open UiPath workspace</SourceLink>
        </div>
        <div className="traceability-grid">
          <div>
            <span className="eyebrow">UIPATH FLOW</span>
            <strong>{intelligenceConfig.processName}</strong>
            <p>{intelligenceConfig.folderPath}</p>
            {intelligenceConfig.studioWebUrl && (
              <SourceLink url={intelligenceConfig.studioWebUrl}>
                View Flow configuration
              </SourceLink>
            )}
          </div>
          <div>
            <span className="eyebrow">PERSISTENCE RECEIPT</span>
            <strong>
              {recordId ? "Record saved" : "Awaiting a successful run"}
            </strong>
            <p className="mono">{recordId || intelligenceConfig.entityName}</p>
            {job && <p className="mono">Job {job.key}</p>}
          </div>
          <div>
            <span className="eyebrow">ENTIRE & SOURCE</span>
            <strong>Development traceability</strong>
            <p>
              Entire checkpoints record the build sessions. Review them
              alongside the source commits.
            </p>
            <SourceLink url="https://github.com/Dantusaikamal/Signal/commits/main">
              View source history
            </SourceLink>
          </div>
        </div>
        <details className="setup-details">
          <summary>
            <ExternalLink size={13} />
            Setup & deployment status
          </summary>
          {intelligenceConfig.runtimeBlocker && (
            <p className="warning">
              Latest runtime check: {intelligenceConfig.runtimeBlocker}
            </p>
          )}
          <p>
            {intelligenceConfig.deployed
              ? "Flow deployment was recorded by the Signal deployment script. Runtime access is checked when you generate."
              : "The Signal Flow has not been marked deployed. Use the exact setup and deployment commands in README.md before generating."}
          </p>
          <p>
            No report or record is claimed until UiPath returns a successful job
            and a Data Fabric record ID.
          </p>
        </details>
      </section>
    </div>
  );
}
