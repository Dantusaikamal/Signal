// Upload authoring configuration to Studio Web; does not publish/deploy or run an agent.
import {
  run,
  runJson,
  readJson,
  writeJson,
  loginStatus,
  findObject,
} from "./lib.mjs";
const dir = "automation/SignalIntelligence";
const status = loginStatus();
if (!status.loggedIn)
  throw new Error("Run npm run login yourself, then retry.");
if (!run("node", ["scripts/signal-build.mjs"])) process.exit(1);
if (!run("uip", ["solution", "resources", "refresh", "--solution-folder", dir]))
  process.exit(1);
const result = runJson("uip", ["solution", "upload", dir]);
if (!result.ok) throw new Error("Studio Web upload failed: " + result.text);
const url = findObject(result.json?.Data, (value) =>
  Object.values(value).some(
    (v) => typeof v === "string" && /^https:\/\//.test(v) && /studio/i.test(v),
  ),
);
const cfg = readJson("src/uipath/signal.json");
cfg.orgName = status.org;
cfg.tenantName = status.tenant;
const studioUrl =
  url &&
  Object.values(url).find(
    (v) => typeof v === "string" && /^https:\/\//.test(v) && /studio/i.test(v),
  );
if (studioUrl) cfg.studioWebUrl = studioUrl;
writeJson("src/uipath/signal.json", cfg);
console.log(
  "Uploaded configuration to Studio Web. No model run, package publish or deployment was performed.",
);
if (studioUrl) console.log("Open Flow configuration: " + studioUrl);
