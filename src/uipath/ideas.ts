// Calls into UiPath for the Automation Idea Intake app.
//
//   scoreIdea(sdk, idea)  starts the IdeaScorer Flow, waits for it, returns its output
//   listIdeas(sdk)        reads the AutomationIdea entity in Data Fabric, best payback first
//
// The Flow lives in automation/IdeaIntake and is deployed with `npm run flow:ship`,
// which also writes the folder it landed in to ./automation.json.
import type { UiPath } from '@uipath/uipath-typescript/core'
import { Processes } from '@uipath/uipath-typescript/processes'
import { Jobs } from '@uipath/uipath-typescript/jobs'
import { Entities } from '@uipath/uipath-typescript/entities'
import automation from './automation.json'

export interface IdeaInput {
  title: string
  submittedBy: string
  minutesPerRun: number
  runsPerWeek: number
  people: number
  hourlyCost: number
  buildDays: number
}

export interface IdeaScore {
  hoursPerYear: number
  savingsPerYear: number
  paybackWeeks: number // 999 means it never pays back
  priority: 'High' | 'Medium' | 'Low'
  pitch: string
  recordId: string
}

export interface Idea extends IdeaInput, Omit<IdeaScore, 'recordId'> {
  id: string
  createdAt?: string
}

const FINISHED = ['Successful', 'Faulted', 'Stopped', 'Cancelled']
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Start the IdeaScorer Flow and wait (up to `timeoutMs`) for its result. */
export async function scoreIdea(sdk: UiPath, idea: IdeaInput, timeoutMs = 90_000): Promise<IdeaScore> {
  const processes = new Processes(sdk)
  const jobs = new Jobs(sdk)

  const [started] = await processes.start(
    { name: automation.processName },
    { folderPath: automation.folderPath, inputArguments: JSON.stringify(idea) },
  )
  if (!started) throw new Error('UiPath did not start the IdeaScorer job.')

  const deadline = Date.now() + timeoutMs
  let state: string = started.state
  while (!FINISHED.includes(state)) {
    if (Date.now() > deadline) throw new Error('IdeaScorer is still running. Check Orchestrator → Jobs.')
    await sleep(2000)
    const job = await jobs.getById(started.key, started.folderId)
    state = job.state
  }
  if (state !== 'Successful') throw new Error(`IdeaScorer finished as ${state}. Check Orchestrator → Jobs for the error.`)

  const output = (await jobs.getOutput(started.key, started.folderId)) ?? {}
  return {
    hoursPerYear: Number(output.hoursPerYear ?? 0),
    savingsPerYear: Number(output.savingsPerYear ?? 0),
    paybackWeeks: Number(output.paybackWeeks ?? 999),
    priority: (String(output.priority ?? 'Low') as IdeaScore['priority']),
    pitch: String(output.pitch ?? ''),
    recordId: String(output.recordId ?? ''),
  }
}

/** All saved ideas (first 100), best payback first. */
export async function listIdeas(sdk: UiPath): Promise<Idea[]> {
  const entities = new Entities(sdk)
  const page = await entities.getRecordsByName(automation.entityName, { pageSize: 100 })
  const ideas = page.items.map((r): Idea => {
    const row = r as unknown as Record<string, unknown>
    return {
      id: String(row.Id),
      createdAt: row.CreateTime ? String(row.CreateTime) : undefined,
      title: String(row.Title ?? ''),
      submittedBy: String(row.SubmittedBy ?? ''),
      minutesPerRun: Number(row.MinutesPerRun ?? 0),
      runsPerWeek: Number(row.RunsPerWeek ?? 0),
      people: Number(row.People ?? 0),
      hourlyCost: Number(row.HourlyCost ?? 0),
      buildDays: Number(row.BuildDays ?? 0),
      hoursPerYear: Number(row.HoursPerYear ?? 0),
      savingsPerYear: Number(row.SavingsPerYear ?? 0),
      paybackWeeks: Number(row.PaybackWeeks ?? 999),
      priority: (String(row.Priority ?? 'Low') as Idea['priority']),
      pitch: String(row.Pitch ?? ''),
    }
  })
  return ideas.sort((a, b) => a.paybackWeeks - b.paybackWeeks || b.savingsPerYear - a.savingsPerYear)
}
