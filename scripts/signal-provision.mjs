// User-run schema approval gate. This script never deploys or runs a model.
import { readJson, uipJson, run, loginStatus } from "./lib.mjs";
const schema = readJson("automation/SignalBriefing.entity.json");
console.log("Proposed TENANT-LEVEL Data Fabric entity: SignalBriefing");
console.log(JSON.stringify(schema, null, 2));
if (
  !process.argv.includes("--approve-schema") ||
  !process.argv.includes("--tenant")
) {
  console.log(
    "\nReview the complete schema above. To create exactly this tenant-level entity, run:\n  node scripts/signal-provision.mjs --tenant --approve-schema",
  );
  process.exit(0);
}
if (!loginStatus().loggedIn)
  throw new Error("Run npm run login yourself, then retry.");
const listed = uipJson(["df", "entities", "list", "--native-only"]);
if (!listed.ok)
  throw new Error(
    "Could not list native Data Fabric entities: " +
      (listed.stderr || listed.stdout),
  );
const rows = Array.isArray(listed.json?.Data)
  ? listed.json.Data
  : listed.json?.Data?.Items;
if (!Array.isArray(rows))
  throw new Error(
    "Unexpected entity list shape; inspect the CLI response before creating anything.",
  );
const found = rows.find((row) => (row.Name ?? row.name) === "SignalBriefing");
if (found) {
  const id = found.Id ?? found.id;
  if (!id) throw new Error("Entity exists but its ID was not returned.");
  const detail = uipJson(["df", "entities", "get", String(id)]);
  if (!detail.ok)
    throw new Error("Cannot verify existing SignalBriefing schema.");
  const fields = detail.json?.Data?.Fields ?? [];
  for (const expected of schema.fields) {
    const actual = fields.find((f) => f.Name === expected.name);
    if (!actual || actual.FieldDataType?.Name !== expected.type)
      throw new Error(
        "Existing entity schema mismatch for " +
          expected.name +
          ". No mutation performed.",
      );
  }
  console.log("Existing SignalBriefing schema verified; no entity created.");
} else if (
  !run("uip", [
    "df",
    "entities",
    "create",
    "SignalBriefing",
    "--file",
    "automation/SignalBriefing.entity.json",
  ])
)
  process.exit(1);
// Verify the live schema after creation as well as on reuse. Never assume the write succeeded.
const verifiedList = uipJson(["df", "entities", "list", "--native-only"]);
const verifiedRows = Array.isArray(verifiedList.json?.Data)
  ? verifiedList.json.Data
  : verifiedList.json?.Data?.Items;
const verifiedEntity = verifiedRows?.find(
  (row) => (row.Name ?? row.name) === "SignalBriefing",
);
if (!verifiedList.ok || !verifiedEntity)
  throw new Error("SignalBriefing was not found after provisioning.");
const verifiedSchema = uipJson([
  "df",
  "entities",
  "get",
  String(verifiedEntity.Id ?? verifiedEntity.id),
]);
if (!verifiedSchema.ok)
  throw new Error("Cannot read back the provisioned schema.");
for (const expected of schema.fields) {
  const field = verifiedSchema.json?.Data?.Fields?.find(
    (f) => f.Name === expected.name,
  );
  if (
    !field ||
    field.FieldDataType?.Name !== expected.type ||
    (expected.isRequired && !field.IsRequired) ||
    (expected.isUnique && !field.IsUnique)
  )
    throw new Error("Live schema verification failed for " + expected.name);
}
console.log("Data Fabric schema verified. The Flow has not been deployed.");
