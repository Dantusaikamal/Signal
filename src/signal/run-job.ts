export interface JobReceipt {
  key: string;
  folderId: number;
  state: string;
}
export interface JobGateway {
  read: (job: JobReceipt) => Promise<{ state: string }>;
  output: (job: JobReceipt) => Promise<Record<string, unknown> | null>;
}
export class PendingIntelligenceError extends Error {
  readonly job: JobReceipt;
  constructor(job: JobReceipt) {
    super(
      "The Flow is still running. Resume checking this job; do not start a duplicate run.",
    );
    this.name = "PendingIntelligenceError";
    this.job = job;
  }
}
export async function waitForIntelligence(
  gateway: JobGateway,
  job: JobReceipt,
  options: {
    timeoutMs?: number;
    intervalMs?: number;
    onState?: (state: string) => void;
  } = {},
) {
  const deadline = Date.now() + (options.timeoutMs ?? 180_000);
  let state = job.state;
  while (!["Successful", "Faulted", "Stopped", "Cancelled"].includes(state)) {
    options.onState?.(state);
    if (Date.now() >= deadline)
      throw new PendingIntelligenceError({ ...job, state });
    await new Promise((resolve) =>
      setTimeout(resolve, options.intervalMs ?? 2000),
    );
    state = (await gateway.read(job)).state;
  }
  options.onState?.(state);
  if (state !== "Successful")
    throw new Error(
      `SignalBriefing finished as ${state}. Inspect this job in UiPath Orchestrator. No successful save is claimed.`,
    );
  const output = await gateway.output(job);
  if (
    !output ||
    typeof output.recordId !== "string" ||
    !output.recordId ||
    typeof output.briefingJson !== "string"
  )
    throw new Error(
      "The Flow completed without a saved briefing receipt. Inspect its output in UiPath.",
    );
  return {
    briefingJson: output.briefingJson,
    recordId: output.recordId,
    jobKey: job.key,
    folderId: job.folderId,
  };
}
