// The Working with AI group. The product owner hasn't opened it yet, so only previews
// have it: working-with-ai.live.js takes the place of this file on the live site, and
// files.live.js leaves out the tools themselves. See scripts/variants.js. When the first
// tool opens, all of this goes to registry.js and needs.js.
export const tools = [
  {
    id: 'prompt-checker',
    name: 'Prompt checker',
    description:
      'See what is vague, missing or contradictory in a prompt before you send it',
    available: false,
    inPreviews: true,
  },
  {
    id: 'safe-to-paste',
    name: 'Safe to paste',
    description:
      'Put made-up words in place of private things before a text goes to an AI',
    available: false,
    inPreviews: true,
  },
  {
    id: 'answer-checker',
    name: 'AI answer checker',
    description:
      'Split an answer into claims, and keep track of which ones you checked',
    available: false,
    inPreviews: true,
  },
  {
    id: 'agent-instructions',
    name: 'Agent instructions writer',
    description:
      "Write a skill or instructions for an agent, with a stop before what can't be undone",
    available: false,
    inPreviews: true,
  },
  {
    id: 'ai-fit',
    name: 'AI fit check',
    description:
      'Weigh up if AI is right for a job, or if a simple rule is enough',
    available: false,
    inPreviews: true,
  },
  {
    id: 'ai-test-set',
    name: 'AI test set builder',
    description:
      'Collect questions with the answers you expect, and compare two versions',
    available: false,
    inPreviews: true,
  },
  {
    id: 'ai-requirements',
    name: 'AI feature requirements',
    description:
      'Decide what happens when the AI is wrong, unsure, slow or down',
    available: false,
    inPreviews: true,
  },
  {
    id: 'ai-cost',
    name: 'AI cost estimator',
    description:
      'Estimate the cost of a month from your own prices, as low, likely and high',
    available: false,
    inPreviews: true,
  },
];

export const groups = [
  {
    id: 'working-with-ai',
    name: 'Working with AI',
    tools: tools.map(({ id }) => id),
  },
];

export const needs = {
  'prompt-checker':
    'check my prompt, improve my prompt, prompt engineering, write a better prompt, why is the AI answer bad, chatgpt prompt, prompt for claude, my prompt does not work, system prompt, vague prompt',
  'safe-to-paste':
    'remove names before chatgpt, hide personal data, anonymize text, redact, can I paste this into AI, remove private information, mask a text, hide names in an email, take out passwords and keys, confidential text',
  'answer-checker':
    'is this AI answer true, check an AI answer, fact check, hallucination, check sources, did chatgpt make this up, verify what an AI wrote, made-up source, can I trust this answer',
  'agent-instructions':
    'write a skill, SKILL.md, AGENTS.md, agent instructions, instructions for claude, custom gpt instructions, system prompt for an agent, teach an agent, make an AI ask first',
  'ai-fit':
    'should we use AI, is AI right for this, AI use case, AI or automation, where can we use AI, AI business case, do we need AI, rule or AI',
  'ai-test-set':
    'test an AI, AI evaluation, evals, test questions for a chatbot, compare two prompts, golden set, is the new prompt better, test a chatbot, did the new model get worse',
  'ai-requirements':
    'requirements for AI, AI feature, chatbot requirements, what if the AI is wrong, OWASP LLM, human in the loop, AI risks, prompt injection, specify an AI assistant',
  'ai-cost':
    'how much does AI cost, token cost, AI budget, API cost calculator, cost of a chatbot, words to tokens, price of an AI feature, cost of an agent',
};
