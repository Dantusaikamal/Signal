// Run only when the user elects to deploy. Does not deploy the Coded App.
import {
  run,
  runJson,
  uipJson,
  readJson,
  writeJson,
  loginStatus,
  git,
  pick,
} from "./lib.mjs";
const name = "SignalIntelligence",
  dir = "automation/SignalIntelligence";
const status = loginStatus();
if (!status.loggedIn)
  throw new Error("Run npm run login yourself, then retry.");
if (
  git(["status", "--porcelain"]).stdout &&
  !process.argv.includes("--allow-dirty")
)
  throw new Error(
    "Commit M2 before deploying, or explicitly pass --allow-dirty.",
  );
const version =
  process.env.SIGNAL_VERSION ||
  `1.0.${git(["rev-list", "--count", "HEAD"]).stdout}`;
const parent = process.env.UIPATH_FOLDER || "Shared";
if (!run("node", ["scripts/signal-build.mjs"])) process.exit(1);
const entities = uipJson(["df", "entities", "list", "--native-only"]);
if (
  !entities.ok ||
  !(entities.json?.Data ?? []).some(
    (e) => (e.Name ?? e.name) === "SignalBriefing",
  )
)
  throw new Error(
    "Provision the approved SignalBriefing schema first: node scripts/signal-provision.mjs --tenant --approve-schema",
  );
if (!run("uip", ["solution", "resources", "refresh", "--solution-folder", dir]))
  process.exit(1);
if (
  !run("uip", [
    "solution",
    "pack",
    dir,
    ".uipath/signal",
    "--name",
    name,
    "--version",
    version,
  ])
)
  process.exit(1);
if (
  !run("uip", ["solution", "publish", `.uipath/signal/${name}_${version}.zip`])
)
  process.exit(1);
const list = uipJson(["solution", "deploy", "list"]);
if (!list.ok)
  throw new Error("Cannot inspect existing deployments. No deploy attempted.");
const data = list.json?.Data;
const deployments = Array.isArray(data)
  ? data
  : (data?.Items ?? data?.Deployments);
if (!Array.isArray(deployments))
  throw new Error(
    "Unexpected deployment list shape. Inspect it before deploying.",
  );
const existing = deployments.find(
  (d) => (d.Name ?? d.name ?? d.SolutionName) === name,
);
const args = existing
  ? [
      "solution",
      "deploy",
      "upgrade",
      "--name",
      name,
      "--package-name",
      name,
      "--version",
      version,
    ]
  : [
      "solution",
      "deploy",
      "run",
      "-n",
      name,
      "--package-name",
      name,
      "--package-version",
      version,
      "--folder-name",
      name,
      "--parent-folder-path",
      parent,
    ];
const result = runJson("uip", args);
if (!result.ok) throw new Error("Deployment failed: " + result.text);
const activation = pick(result.json?.Data ?? {}, "ActivationStatus");
if (activation && activation !== "SuccessfulActivate")
  throw new Error(
    "Deployment is not activated: " +
      activation +
      ". Inspect solution deploy status. Browser configuration was not marked deployed.",
  );
const cfg = readJson("src/uipath/signal.json");
cfg.folderPath = String(
  pick(result.json?.Data ?? {}, "FolderPath") ?? `${parent}/${name}`,
);
if (!cfg.folderPath.startsWith(parent + "/"))
  cfg.folderPath = `${parent}/${cfg.folderPath}`;
cfg.orgName = status.org;
cfg.tenantName = status.tenant;
cfg.deployed = true;
writeJson("src/uipath/signal.json", cfg);
console.log(
  "SignalBriefing deployed in " +
    cfg.folderPath +
    ". Commit src/uipath/signal.json, then build/ship the app separately.",
);
