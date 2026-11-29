/**
 * IdeaScorer: scores an automation idea and saves it to Data Fabric.
 *
 * Called by the workshop's Coded App (processes.start) with the numbers a person
 * typed in. Steps:
 *   1. score    - yearly hours and money saved, payback in weeks, a priority and a
 *                 3-line pitch (plain JavaScript, no agent needed)
 *   2. saveIdea - writes the idea and its score to the AutomationIdea entity
 *   3. return   - hands the score and the new record id back to the app
 *
 * Priority rule (change it to fit your team):
 *   payback <= 8 weeks  -> High
 *   payback <= 26 weeks -> Medium
 *   otherwise           -> Low (also when it never pays back)
 */
import { flow, script, dataFabricCreate, input, out, types, type FlowVars } from '@uipath/maestro-builder-sdk';

export default flow('425ce0f0-ce64-4507-b7c7-0001145b29d4')
  .schemaVersion('1.9')
  .name('IdeaScorer')
  .input({
    title: types.string,
    submittedBy: types.string,
    minutesPerRun: types.number,
    runsPerWeek: types.number,
    people: types.number,
    hourlyCost: types.number,
    buildDays: types.number,
  })
  .output({
    hoursPerYear: types.number,
    savingsPerYear: types.number,
    paybackWeeks: types.number,
    priority: types.string,
    pitch: types.string,
    recordId: types.string,
  })
  .step('score', script(score, {
    returns: { hoursPerYear: 'number', savingsPerYear: 'number', paybackWeeks: 'number', priority: 'string', pitch: 'string' },
  }))
  .step('saveIdea', dataFabricCreate({
    entity: 'AutomationIdea',
    values: {
      Title: input('title'),
      SubmittedBy: input('submittedBy'),
      MinutesPerRun: input('minutesPerRun'),
      RunsPerWeek: input('runsPerWeek'),
      People: input('people'),
      HourlyCost: input('hourlyCost'),
      BuildDays: input('buildDays'),
      HoursPerYear: out('score', 'hoursPerYear'),
      SavingsPerYear: out('score', 'savingsPerYear'),
      PaybackWeeks: out('score', 'paybackWeeks'),
      Priority: out('score', 'priority'),
      Pitch: out('score', 'pitch'),
    },
  }))
  .return({
    hoursPerYear: out('score', 'hoursPerYear'),
    savingsPerYear: out('score', 'savingsPerYear'),
    paybackWeeks: out('score', 'paybackWeeks'),
    priority: out('score', 'priority'),
    pitch: out('score', 'pitch'),
    recordId: out('saveIdea', 'Id'),
  })
  .build();

function score($vars: FlowVars) {
  const minutes = Math.max(0, Number($vars.start.output.minutesPerRun) || 0);
  const runs = Math.max(0, Number($vars.start.output.runsPerWeek) || 0);
  const people = Math.max(1, Number($vars.start.output.people) || 1);
  const rate = Math.max(0, Number($vars.start.output.hourlyCost) || 0);
  const buildDays = Math.max(0, Number($vars.start.output.buildDays) || 0);
  const title = String($vars.start.output.title || 'this task');

  const hoursPerYear = Math.round((minutes * runs * people * 52) / 60);
  const savingsPerYear = Math.round(hoursPerYear * rate);
  const buildCost = buildDays * 8 * rate;
  const savingsPerWeek = savingsPerYear / 52;
  const neverPaysBack = savingsPerWeek <= 0;
  const paybackWeeks = neverPaysBack ? 999 : Math.max(1, Math.ceil(buildCost / savingsPerWeek));

  let priority = 'Low';
  if (!neverPaysBack && paybackWeeks <= 8) priority = 'High';
  else if (!neverPaysBack && paybackWeeks <= 26) priority = 'Medium';

  const payback = neverPaysBack ? 'It never pays back at these numbers.' : 'It pays for itself in ' + paybackWeeks + ' weeks.';
  const pitch = 'Automating "' + title + '" frees ' + hoursPerYear + ' hours a year, worth about ' + savingsPerYear + ' in cost. ' + payback + ' Priority: ' + priority + '.';

  return { hoursPerYear, savingsPerYear, paybackWeeks, priority, pitch };
}
