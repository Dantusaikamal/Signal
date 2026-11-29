// PitchPilot: type an automation idea, get a score, the UiPath product that fits, and a post for X.
import { flow, manual, inlineAgent, script, input, out, types } from "@uipath/maestro-builder-sdk";

export default flow("182b66a0-5c28-4f94-8b21-66aaf6f836b6")
  .schemaVersion("1.9")
  .name("PitchPilot")
  .trigger(manual(), { version: "1.0" })
  .input({ idea: types.string })
  .output({ score: types.number, product: types.string, why: types.string, post: types.string })

  .step("coach", inlineAgent({
    model: "gpt-5-mini-2025-08-07",
    maxTokenPerResponse: 4000,
    systemPrompt:
      "You are a judge at an automation hackathon. Read one automation idea and return a result "
      + "conforming to the output schema. "
      + "score: a whole number from 1 to 10 for how useful and buildable in 3 hours the idea is. "
      + "product: the single UiPath product that fits best (for example Maestro Flow, Agents, "
      + "Coded Apps, Studio Web, Document Understanding, Integration Service). "
      + "why: one sentence, at most 25 words, on why it scores that way. "
      + "post: a punchy post for X, at most 220 characters, no hashtags.",
    userPrompt: "Idea: {{input.idea}}",
    inputs: { idea: input("idea") },
    returns: { score: "number", product: "string", why: "string", post: "string" },
  }))

  .step("format", script({
    code:
      'const tags = " #UiPath #Agentic";'
      + "const text = String($vars.coach.output.post || '').trim();"
      + "const room = 280 - tags.length;"
      + "return (text.length > room ? text.slice(0, room - 1) + '…' : text) + tags;",
  }))

  .return({
    score: out("coach", "score"),
    product: out("coach", "product"),
    why: out("coach", "why"),
    post: out("format"),
  })
  .build();
