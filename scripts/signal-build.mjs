import { run, c } from "./lib.mjs";
process.chdir("automation/SignalIntelligence/SignalBriefing");
for (const args of [
  ["maestro", "flow", "check", ".flow-sdk/SignalBriefing.flow.ts", "--source"],
  [
    "maestro",
    "flow",
    "compile",
    ".flow-sdk/SignalBriefing.flow.ts",
    "-o",
    "SignalBriefing.flow",
  ],
  ["maestro", "flow", "validate", "SignalBriefing.flow"],
  ["maestro", "flow", "format", "SignalBriefing.flow"],
])
  if (!run("uip", args)) process.exit(1);
console.log(
  c.ok(
    "SignalBriefing checked, compiled, validated and laid out. No cloud run or deployment was performed.",
  ),
);
