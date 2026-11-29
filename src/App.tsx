// Automation Idea Intake: the finished demo app.
// A form sends a manual task to the IdeaScorer Flow (UiPath Maestro), which scores it and saves
// it to Data Fabric. The result card shows the Flow's output; the board lists every saved idea.
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from './uipath/auth.tsx'
import { listIdeas, scoreIdea } from './uipath/ideas.ts'
import type { Idea, IdeaInput, IdeaScore } from './uipath/ideas.ts'

const EMPTY: IdeaInput = {
  title: '',
  submittedBy: '',
  minutesPerRun: 15,
  runsPerWeek: 20,
  people: 2,
  hourlyCost: 40,
  buildDays: 5,
}

const SAMPLE: IdeaInput = {
  title: 'Copy invoice data into the ERP',
  submittedBy: 'Demo',
  minutesPerRun: 15,
  runsPerWeek: 40,
  people: 3,
  hourlyCost: 35,
  buildDays: 5,
}

const NUMBER_FIELDS: { key: keyof IdeaInput; label: string; step: string }[] = [
  { key: 'minutesPerRun', label: 'Minutes per run', step: '1' },
  { key: 'runsPerWeek', label: 'Runs per week', step: '1' },
  { key: 'people', label: 'People who do it', step: '1' },
  { key: 'hourlyCost', label: 'Hourly cost', step: '1' },
  { key: 'buildDays', label: 'Build effort (days)', step: '0.5' },
]

const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
const payback = (weeks: number) => (weeks >= 999 ? 'Never' : `${weeks} wk`)

function PriorityBadge({ priority }: { priority: string }) {
  return <span className={`badge badge-${priority.toLowerCase()}`}>{priority}</span>
}

export default function App() {
  const { sdk, isAuthenticated, isLoading, error: authError, login } = useAuth()
  const [form, setForm] = useState<IdeaInput>(EMPTY)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<IdeaScore | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ideas, setIdeas] = useState<Idea[]>([])
  const [boardError, setBoardError] = useState<string | null>(null)

  const refreshBoard = useCallback(async () => {
    if (!sdk) return
    try {
      setIdeas(await listIdeas(sdk))
      setBoardError(null)
    } catch (err) {
      setBoardError(err instanceof Error ? err.message : 'Could not load the board.')
    }
  }, [sdk])

  useEffect(() => {
    if (isAuthenticated) void refreshBoard()
  }, [isAuthenticated, refreshBoard])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!sdk || !form.title.trim()) return
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      setResult(await scoreIdea(sdk, { ...form, title: form.title.trim() }))
      await refreshBoard()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The Flow did not answer.')
    } finally {
      setBusy(false)
    }
  }

  const totalHours = ideas.reduce((sum, i) => sum + i.hoursPerYear, 0)
  const totalSavings = ideas.reduce((sum, i) => sum + i.savingsPerYear, 0)

  return (
    <main className="page">
      <header className="hero">
        <p className="eyebrow">UiPath Flow · Data Fabric · Coded App</p>
        <h1>Automation Idea Intake</h1>
        <p className="lede">Type in a manual task. A UiPath Flow scores it, writes a pitch and saves it for your team.</p>
      </header>

      {isLoading && <p className="muted">Connecting to UiPath…</p>}

      {!isLoading && !isAuthenticated && (
        <section className="card center">
          <p>{authError ?? 'Sign in to send ideas to the IdeaScorer Flow.'}</p>
          {sdk && (
            <button className="primary" onClick={() => void login()}>
              Sign in with UiPath
            </button>
          )}
        </section>
      )}

      {isAuthenticated && (
        <>
          <section className="grid">
            <form className="card" onSubmit={submit}>
              <h2>New idea</h2>
              <label>
                Task to automate
                <input
                  required
                  value={form.title}
                  placeholder="e.g. Copy invoice data into the ERP"
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>
              <label>
                Submitted by
                <input value={form.submittedBy} onChange={(e) => setForm({ ...form, submittedBy: e.target.value })} />
              </label>
              <div className="fields">
                {NUMBER_FIELDS.map((f) => (
                  <label key={f.key}>
                    {f.label}
                    <input
                      type="number"
                      min="0"
                      step={f.step}
                      value={form[f.key] as number}
                      onChange={(e) => setForm({ ...form, [f.key]: Number(e.target.value) })}
                    />
                  </label>
                ))}
              </div>
              <div className="actions">
                <button className="primary" type="submit" disabled={busy}>
                  {busy ? 'The Flow is scoring…' : 'Score it with UiPath'}
                </button>
                <button type="button" className="ghost" disabled={busy} onClick={() => setForm(SAMPLE)}>
                  Load sample
                </button>
              </div>
              {error && <p className="error">{error}</p>}
            </form>

            <section className="card result" aria-live="polite">
              <h2>Flow result</h2>
              {!result && !busy && <p className="muted">Submit an idea to see what the IdeaScorer Flow returns.</p>}
              {busy && <p className="muted">Job started in Orchestrator. Waiting for the Flow…</p>}
              {result && (
                <>
                  <PriorityBadge priority={result.priority} />
                  <dl className="stats">
                    <div>
                      <dt>Hours a year</dt>
                      <dd>{fmt(result.hoursPerYear)}</dd>
                    </div>
                    <div>
                      <dt>Saved a year</dt>
                      <dd>{fmt(result.savingsPerYear)}</dd>
                    </div>
                    <div>
                      <dt>Payback</dt>
                      <dd>{payback(result.paybackWeeks)}</dd>
                    </div>
                  </dl>
                  <p className="pitch">{result.pitch}</p>
                  <button type="button" className="ghost" onClick={() => void navigator.clipboard?.writeText(result.pitch)}>
                    Copy pitch
                  </button>
                </>
              )}
            </section>
          </section>

          <section className="card">
            <div className="board-head">
              <h2>Idea board</h2>
              <p className="muted">
                {ideas.length} ideas · {fmt(totalHours)} hours · {fmt(totalSavings)} saved a year
              </p>
            </div>
            {boardError && <p className="error">{boardError}</p>}
            {!boardError && ideas.length === 0 && <p className="muted">No ideas yet. Load the sample and score it.</p>}
            {ideas.length > 0 && (
              <ol className="board">
                {ideas.map((idea) => (
                  <li key={idea.id}>
                    <div>
                      <strong>{idea.title}</strong>
                      <span className="muted"> · {idea.submittedBy || 'anonymous'}</span>
                    </div>
                    <div className="row-stats">
                      <span>{fmt(idea.savingsPerYear)} / yr</span>
                      <span>{payback(idea.paybackWeeks)}</span>
                      <PriorityBadge priority={idea.priority} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}

      <footer className="footer">Built with OpenAI Codex · sessions tracked by Entire · hosted on UiPath Coded Apps</footer>
    </main>
  )
}
