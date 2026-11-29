const record = $vars.saveBriefing.output;
if (!record || typeof record.Id !== 'string' || !record.Id.trim()) {
  throw new Error('Data Fabric did not return a saved briefing ID. Inspect the existing write before retrying.');
}
return {recordId: record.Id};
