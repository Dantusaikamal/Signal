// One real debug run. Uses UiPath credits and writes one Data Fabric briefing. Never deploys.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { snapshotInput } from "../src/signal/transport.mjs";
import {
  run,
  runJson,
  loginStatus,
  readJson,
  writeJson,
  pick,
  findObject,
} from "./lib.mjs";
const file = process.argv.find((value, i) => i > 1 && !value.startsWith("--"));
if (!file)
  throw new Error(
    "Export/copy a real developer snapshot from Intelligence first, then run: node scripts/signal-test.mjs path/to/snapshot.json",
  );
if (!loginStatus().loggedIn)
  throw new Error("Run npm run login yourself first.");
const snapshot = JSON.parse(
  readFileSync(resolve(file), "utf8").replace(/^\uFEFF/, ""),
);
if (snapshot.schemaVersion !== 1 || !snapshot.profile?.username)
  throw new Error(
    "Expected a Signal developer snapshot, not a profile settings export.",
  );
const transportInput = snapshotInput(snapshot, randomUUID());
if (!process.argv.includes('--skip-build') && !run("node", ["scripts/signal-build.mjs"])) process.exit(1);
mkdirSync(".uipath", { recursive: true });
const inputPath = resolve(".uipath/signal-debug-input.json");
writeFileSync(inputPath, JSON.stringify(transportInput));
if (
  !run("uip", [
    "solution",
    "resources",
    "refresh",
    "--solution-folder",
    "automation/SignalIntelligence",
  ])
)
  process.exit(1);
process.chdir("automation/SignalIntelligence");
const result = runJson("uip", [
  "maestro",
  "flow",
  "debug",
  "SignalBriefing",
  "--inputs",
  "@" + inputPath,
  "--timeout",
  "180",
  "--log-level",
  "error",
  "--summary",
]);
writeJson(
  "../../.uipath/signal-debug-response.json",
  result.json ?? { rawOutput: result.text },
);
const raw = result.json?.Data ?? {};
const outputs =
  findObject(raw, (value) => pick(value, "briefingJson") !== undefined) ?? {};
const data = {
  status: pick(raw, "status", "finalStatus"),
  instance: pick(raw, "instance", "instanceId"),
  url: pick(raw, "url", "studioWebUrl"),
  failed: pick(raw, "failed", "failedElements"),
  briefing: pick(raw, "briefing") ?? pick(outputs, "briefingJson"),
  recordId: pick(raw, "recordId") ?? pick(outputs, "recordId"),
  incidents: pick(raw, "incidents"),
};
const cfg = readJson("../../src/uipath/signal.json");
if (
  !result.ok ||
  data?.status !== "Completed" ||
  !data.recordId ||
  !data.briefing ||
  data.failed?.length
) {
  cfg.lastDebugStatus = "NotCompleted";
  cfg.runtimeBlocker =
    result.json?.Context?.ErrorCode === "1230"
      ? "Personal Automation is not provisioned for the current user (HTTP 409, code 1230). Enable it in Orchestrator before debugging."
      : "The last debug attempt did not complete. Inspect the saved response before starting another run.";
  writeJson("../../src/uipath/signal.json", cfg);
  throw new Error(
    "Real Flow run did not produce a persisted briefing. Response saved to .uipath/signal-debug-response.json. Inspect the returned instance; do not rerun merely to inspect it.\n" +
      result.text,
  );
}
cfg.runtimeBlocker = "";
cfg.lastDebugStatus = "Completed";
if (data.url) cfg.studioWebUrl = data.url;
writeJson("../../src/uipath/signal.json", cfg);
writeJson("../../.uipath/signal-last-run.json", data);
console.log(
  "PASS: real inline agent completed; Data Fabric record " +
    data.recordId +
    ". Studio Web: " +
    (data.url ?? "see CLI output"),
);
