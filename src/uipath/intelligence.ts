import type { UiPath } from "@uipath/uipath-typescript/core";
import { Processes } from "@uipath/uipath-typescript/processes";
import { Jobs } from "@uipath/uipath-typescript/jobs";
import {
  Entities,
  QueryFilterOperator,
} from "@uipath/uipath-typescript/entities";
import config from "./signal.json";
import oauth from "../../uipath.json";
import { parseBriefing } from "../signal/intelligence";
import type { DeveloperSnapshot } from "../signal/intelligence";
import { waitForIntelligence } from "../signal/run-job";
import { snapshotInput } from "../signal/transport.mjs";
import type { JobReceipt } from "../signal/run-job";

export const intelligenceConfig = config;
export const portalUrl = `${config.portalBaseUrl}/${encodeURIComponent(config.orgName)}/${encodeURIComponent(config.tenantName)}/`;
export function assertIntelligenceConfig() {
  if (!oauth.clientId || !oauth.orgName || !oauth.tenantName)
    throw new Error(
      "UiPath browser sign-in is not configured. Complete the Signal setup commands first.",
    );
  const scopes = new Set(oauth.scope.split(/\s+/));
  for (const scope of [
    "OR.Execution",
    "OR.Jobs",
    "OR.Folders.Read",
    "DataFabric.Schema.Read",
    "DataFabric.Data.Read",
  ])
    if (!scopes.has(scope))
      throw new Error(
        `UiPath OAuth scope ${scope} is missing. Update the app configuration.`,
      );
}
export async function startIntelligence(
  sdk: UiPath,
  snapshot: DeveloperSnapshot,
  onStarted: (job: JobReceipt) => void,
) {
  assertIntelligenceConfig();
  const args = snapshotInput(snapshot, crypto.randomUUID());
  const [job] = await new Processes(sdk).start(
    { name: config.processName },
    {
      folderPath: config.folderPath,
      inputArguments: JSON.stringify(args),
    },
  );
  if (!job)
    throw new Error(
      "UiPath did not return a SignalBriefing job. Verify the process deployment and folder permissions.",
    );
  const receipt = { key: job.key, folderId: job.folderId, state: job.state };
  onStarted(receipt);
  return receipt;
}
export async function readIntelligence(
  sdk: UiPath,
  receipt: JobReceipt,
  onState?: (state: string) => void,
) {
  const jobs = new Jobs(sdk);
  const result = await waitForIntelligence(
    {
      read: (j) => jobs.getById(j.key, j.folderId),
      output: (j) => jobs.getOutput(j.key, j.folderId),
    },
    receipt,
    { onState },
  );
  return { ...result, briefing: parseBriefing(result.briefingJson) };
}
/** Explicitly the latest 10 for this profile, with a next-page control supplied by the caller. */
export async function listBriefings(
  sdk: UiPath,
  username: string,
  cursor?: { value: string },
) {
  const page = await new Entities(sdk).queryRecords(
    { name: config.entityName },
    {
      pageSize: 10,
      ...(cursor ? { cursor } : {}),
      filterGroup: {
        queryFilters: [
          {
            fieldName: "Username",
            operator: QueryFilterOperator.Equals,
            value: username,
          },
        ],
      },
      selectedFields: ["Id", "Username", "GeneratedAt", "ExecutiveBriefing"],
      sortOptions: [{ fieldName: "GeneratedAt", isDescending: true }],
    },
  );
  return {
    items: page.items.map((row) => ({
      id: String(row.Id),
      username: String(row.Username),
      generatedAt: String(row.GeneratedAt),
      summary: String(row.ExecutiveBriefing),
    })),
    nextCursor: page.hasNextPage ? page.nextCursor : undefined,
  };
}
export async function getBriefing(sdk: UiPath, id: string) {
  // Read both verified text fields by ID; history listings deliberately select summary columns only.
  const row = await new Entities(sdk).getRecordByName(config.entityName, id);
  return {
    recordId: String(row.Id),
    briefing: parseBriefing({
      ...JSON.parse(String(row.ReportJson)),
      evidence: JSON.parse(String(row.EvidenceJson)),
    }),
  };
}
