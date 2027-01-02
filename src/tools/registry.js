// Every tool, in the order from PRODUCT.md. The pages show them in the groups below.
// Set available to true to turn a tool into a link. One with inPreviews has its pages
// in previews and in the browser tests, and is still "Coming soon" everywhere.
export const tools = [
  {
    id: 'user-story-writer',
    name: 'User story writer',
    description:
      'Write stories with Given, When, Then checks, and see what each one is missing',
    available: true,
  },
  {
    id: 'test-case-generator',
    name: 'Test case generator',
    description: 'Turn checks into positive, negative and boundary test cases',
    available: true,
  },
  {
    id: 'traceability-matrix',
    name: 'Traceability matrix',
    description: 'Link requirements, stories and tests, and spot the gaps',
    available: true,
  },
  {
    id: 'data-profile-queries',
    name: 'Data profile queries',
    description: 'List your columns and get quality checks written as SQL',
    available: true,
  },
  {
    id: 'prioritization-scorer',
    name: 'Prioritization scorer',
    description:
      'Score your options with RICE, WSJF or MoSCoW and get a ranked list',
    available: true,
  },
  {
    id: 'stakeholder-map',
    name: 'Stakeholder map',
    description:
      'Place people by influence and interest, and note beliefs to test',
    available: true,
  },
  {
    id: 'process-map',
    name: 'Process map',
    description: 'Type the steps and who does them, and get a diagram',
    available: true,
  },
  {
    id: 'kpi-cards',
    name: 'KPI cards',
    description:
      "Record each measure's baseline, target, owner and calculation",
    available: true,
  },
  {
    id: 'readout-builder',
    name: 'Readout builder',
    description: 'Shape the same facts for a sponsor and for a delivery team',
    available: true,
  },
  {
    id: 'requirement-checker',
    name: 'Requirement checker',
    description:
      'Paste requirements and see the words two people would read differently',
    available: true,
  },
  {
    id: 'decision-table',
    name: 'Decision table',
    description:
      'List what a rule depends on, and find the combination nobody decided',
    available: true,
  },
  {
    id: 'status-map',
    name: 'Status map',
    description:
      'List the statuses a thing can have, and find the moves that must be refused',
    available: true,
  },
  {
    id: 'access-matrix',
    name: 'Access matrix',
    description:
      'Set who can see, create, change, approve and delete each thing',
    available: true,
  },
  {
    id: 'release-forecaster',
    name: 'Release forecaster',
    description:
      'Type what the team finished each week, and get a range of dates',
    available: true,
  },
  {
    id: 'story-splitter',
    name: 'Story splitter',
    description:
      'Cut a story that is too big into slices that each do something useful',
    available: true,
  },
  {
    id: 'csv-inspector',
    name: 'CSV inspector',
    description: 'Open a CSV and get a question for everything odd in it',
    available: true,
  },
  {
    id: 'field-mapping',
    name: 'Field mapping',
    description:
      'Say where each field goes, and find what gets lost along the way',
    available: true,
  },
  {
    id: 'experiment-planner',
    name: 'Experiment planner',
    description:
      'Work out how many people and days a test takes, before it starts',
    available: true,
  },
  {
    id: 'business-case',
    name: 'Business case',
    description: 'See when a plan pays back, and which guess decides it',
    available: true,
  },
  {
    id: 'interview-planner',
    name: 'Interview planner',
    description:
      'Turn what you need to learn into questions that get an honest answer',
    available: true,
  },
  {
    id: 'data-dictionary',
    name: 'Data dictionary',
    description:
      'Write down what your words and fields mean, so two people mean the same thing',
    available: true,
  },
  {
    id: 'go-no-go',
    name: 'Go or no-go checklist',
    description:
      'List what has to be true before you launch, with evidence, and see what is still open',
    available: true,
  },
  {
    id: 'risk-log',
    name: 'Risk log',
    description:
      'Write risks people can act on, each with a cause, an effect and an owner',
    available: true,
  },
  {
    id: 'raci-checker',
    name: 'RACI checker',
    description:
      'Say who does each task and who answers for it, and find the gaps and overlaps',
    available: true,
  },
  {
    id: 'story-map',
    name: 'Story map',
    description:
      'Lay out what people do from start to finish, and split it into releases that work',
    available: true,
  },
  {
    id: 'outcome-roadmap',
    name: 'Outcome roadmap',
    description:
      'Sort work into now, next and later, and say what each item changes for people',
    available: true,
  },
  {
    id: 'release-notes',
    name: 'Release notes',
    description:
      'Turn a list of changes into notes people understand, with anything they must do at the top',
    available: true,
  },
  {
    id: 'survey-checker',
    name: 'Survey checker',
    description:
      "Write survey questions that get honest answers, and catch the ones that don't",
    available: true,
  },
  {
    id: 'join-checker',
    name: 'Join checker',
    description:
      'See which rows a join repeats or drops before you trust the total',
    available: true,
  },
  {
    id: 'metric-tree',
    name: 'Metric tree',
    description:
      'Break one number into the parts that make it up, and check that the math works',
    available: true,
  },
  {
    id: 'chart-chooser',
    name: 'Chart chooser',
    description:
      'Get one chart that fits your message, with the reason and what not to use',
    available: true,
  },
  {
    id: 'data-request',
    name: 'Data request form',
    description:
      'Write down what you want to know, and why, before anyone pulls data',
    available: true,
  },
  {
    id: 'dashboard-planner',
    name: 'Dashboard planner',
    description:
      'List the charts a dashboard needs, and what people will do with each',
    available: true,
  },
  {
    id: 'bug-report',
    name: 'Bug report writer',
    description:
      'Write what you did, expected and saw, so others can see the same bug',
    available: true,
  },
  {
    id: 'finding-writer',
    name: 'Finding writer',
    description:
      "Write one thing your data shows, how you know, and what it can't tell you",
    available: true,
  },
  {
    id: 'use-case-writer',
    name: 'Use case writer',
    description:
      'Write how someone gets one thing done, and what else can happen on the way',
    available: true,
  },
  {
    id: 'gap-analysis',
    name: 'Gap analysis',
    description:
      'Compare how the work goes now with how it should go, and decide what to do about each gap',
    available: true,
  },
  {
    id: 'uat-planner',
    name: 'UAT planner',
    description:
      'Plan user acceptance testing: who tests what, when, with which data, and who signs off',
    available: true,
  },
  {
    id: 'vendor-scorecard',
    name: 'Vendor scorecard',
    description:
      'Compare two to four products against what you need, with proof for every score',
    available: true,
  },
  {
    id: 'assumption-tester',
    name: 'Assumption tester',
    description:
      'List what has to be true for an idea to work, and find out what to test first',
    available: true,
  },
  {
    id: 'capacity-planner',
    name: 'Capacity planner',
    description:
      'See how much your team can really take on, after days off, meetings and surprises',
    available: true,
  },
  {
    id: 'backlog-health',
    name: 'Backlog health check',
    description:
      'Open your backlog and see which items are old, vague, duplicated or too big',
    available: true,
  },
  {
    id: 'test-result-reader',
    name: 'Test result reader',
    description:
      "Enter the counts of an A/B test and see what you can and can't say about it",
    available: true,
  },
  {
    id: 'category-cleaner',
    name: 'Category cleaner',
    description:
      'Group the spellings of the same thing, and get a lookup table and SQL',
    available: true,
  },
  {
    id: 'file-comparer',
    name: 'File comparer',
    description:
      'See which rows were added, removed or changed between two CSV files',
    available: true,
  },
  {
    id: 'timeline-builder',
    name: 'Timeline builder',
    description:
      "Turn dated events into a timeline, and see which dates can't be right",
    available: true,
  },
  {
    id: 'csv-masker',
    name: 'CSV masker',
    description:
      'Hide names, emails and other private values before you share a CSV file',
    available: false,
    inPreviews: true,
  },
  {
    id: 'test-data-maker',
    name: 'Test data maker',
    description:
      'Get made-up rows to test with, awkward ones included, as CSV or SQL',
    available: true,
  },
  {
    id: 'table-diagram',
    name: 'Table diagram',
    description:
      'Draw your tables and how they link, and find the links that go nowhere',
    available: true,
  },
  {
    id: 'window-function-builder',
    name: 'Window function builder',
    description:
      'Get the SQL for a running total, a rank or a share, with an example',
    available: true,
  },
  {
    id: 'query-checker',
    name: 'Query checker',
    description: 'Paste a query and see the common traps in it, line by line',
    available: true,
  },
  {
    id: 'sql-translator',
    name: 'SQL translator',
    description:
      'Paste a query and read in plain words what it does, step by step',
    available: true,
  },
  {
    id: 'definition-of-done',
    name: 'Definition of done',
    description:
      'Build the checklist that every piece of work has to pass, with who checks what',
    available: true,
  },
  {
    id: 'scope-line',
    name: 'Scope line',
    description:
      'Say what is in, what is out and what is undecided, with a reason and who agreed',
    available: true,
  },
  {
    id: 'quality-requirements',
    name: 'Quality requirements',
    description:
      'Write what is needed for speed, uptime, privacy and other things nobody asked for',
    available: true,
  },
  {
    id: 'data-lineage',
    name: 'Data lineage map',
    description:
      'Map where the numbers in a report come from, and find the weak spots',
    available: true,
  },
  {
    id: 'formula-explainer',
    name: 'Formula explainer',
    description:
      'Read in plain words what a formula does, and which traps are in it',
    available: true,
  },
  {
    id: 'formula-error',
    name: 'Formula error helper',
    description:
      'Find out why a formula shows an error, before you hide the error',
    available: true,
  },
  {
    id: 'lookup-builder',
    name: 'Lookup builder',
    description:
      'Get the formula that finds a value in another list, and see what has no match',
    available: true,
  },
  {
    id: 'conditional-formula',
    name: 'Conditional formula builder',
    description:
      'Fill in a small table of rules, and get one formula that covers them all',
    available: true,
  },
  {
    id: 'column-fixer',
    name: 'Date and number fixer',
    description:
      'Turn a messy column of dates or numbers into clean values, without guessing',
    available: true,
  },
  {
    id: 'pivot-planner',
    name: 'Pivot planner',
    description:
      'Get from a question to the rows, columns and values of a pivot table',
    available: true,
  },
  {
    id: 'workbook-checker',
    name: 'Workbook checker',
    description:
      'Open an Excel file and see what could be wrong in it, without changing it',
    available: true,
  },
  {
    id: 'formula-converter',
    name: 'Formula converter',
    description:
      'Turn a formula into SQL, DAX or Google Sheets, and see what will differ',
    available: true,
  },
  {
    id: 'prompt-checker',
    name: 'Prompt checker',
    description:
      'See what is vague, missing or contradictory in a prompt before you send it',
    available: true,
  },
  {
    id: 'safe-to-paste',
    name: 'Safe to paste',
    description:
      'Put made-up words in place of private things before a text goes to an AI',
    available: true,
  },
  {
    id: 'answer-checker',
    name: 'AI answer checker',
    description:
      'Split an answer into claims, and keep track of which ones you checked',
    available: true,
  },
  {
    id: 'agent-instructions',
    name: 'Agent instructions writer',
    description:
      "Write a skill or instructions for an agent, with a stop before what can't be undone",
    available: true,
  },
  {
    id: 'ai-fit',
    name: 'AI fit check',
    description:
      'Weigh up if AI is right for a job, or if a simple rule is enough',
    available: true,
  },
  {
    id: 'ai-test-set',
    name: 'AI test set builder',
    description:
      'Collect questions with the answers you expect, and compare two versions',
    available: true,
  },
  {
    id: 'ai-requirements',
    name: 'AI feature requirements',
    description:
      'Decide what happens when the AI is wrong, unsure, slow or down',
    available: true,
  },
  {
    id: 'ai-cost',
    name: 'AI cost estimator',
    description:
      'Estimate the cost of a month from your own prices, as low, likely and high',
    available: true,
  },
];

// The tools whose pages exist in previews only.
export const inPreviews = tools.filter(
  (tool) => !tool.available && tool.inPreviews,
);

// Those with pages, here or on the live site. Not those that still have to be made.
export const withPages = tools.filter(
  (tool) => tool.available || tool.inPreviews,
);

export function toolPath(tool) {
  return `/tools/${tool.id}`;
}

// The headings on the home page, in the left rail and on the Guides and Templates
// pages, with the tools in the order they show. They only help to find a tool.
// There is no order to follow, and no tool depends on another.
export const groups = [
  {
    id: 'stories',
    name: 'Stories and tests',
    tools: [
      'user-story-writer',
      'requirement-checker',
      'story-splitter',
      'story-map',
      'test-case-generator',
      'traceability-matrix',
      'bug-report',
      'use-case-writer',
      'uat-planner',
      'backlog-health',
      'definition-of-done',
      'quality-requirements',
    ],
  },
  {
    id: 'rules',
    name: 'Rules and processes',
    tools: [
      'process-map',
      'decision-table',
      'status-map',
      'access-matrix',
      'raci-checker',
      'gap-analysis',
    ],
  },
  {
    id: 'planning',
    name: 'Planning',
    tools: [
      'prioritization-scorer',
      'business-case',
      'outcome-roadmap',
      'timeline-builder',
      'release-forecaster',
      'risk-log',
      'go-no-go',
      'vendor-scorecard',
      'assumption-tester',
      'capacity-planner',
      'scope-line',
    ],
  },
  {
    id: 'files',
    name: 'Data files',
    tools: [
      'csv-inspector',
      'data-dictionary',
      'field-mapping',
      'category-cleaner',
      'file-comparer',
      'csv-masker',
      'test-data-maker',
      'data-lineage',
    ],
  },
  {
    id: 'sql',
    name: 'SQL',
    tools: [
      'data-profile-queries',
      'join-checker',
      'table-diagram',
      'window-function-builder',
      'query-checker',
      'sql-translator',
    ],
  },
  {
    id: 'spreadsheets',
    name: 'Spreadsheets',
    tools: [
      'formula-explainer',
      'formula-error',
      'lookup-builder',
      'conditional-formula',
      'column-fixer',
      'pivot-planner',
      'workbook-checker',
      'formula-converter',
    ],
  },
  {
    id: 'working-with-ai',
    name: 'Working with AI',
    tools: [
      'prompt-checker',
      'safe-to-paste',
      'answer-checker',
      'agent-instructions',
      'ai-fit',
      'ai-test-set',
      'ai-requirements',
      'ai-cost',
    ],
  },
  {
    id: 'measuring',
    name: 'Measuring',
    tools: [
      'kpi-cards',
      'metric-tree',
      'experiment-planner',
      'chart-chooser',
      'test-result-reader',
    ],
  },
  {
    id: 'people',
    name: 'People and updates',
    tools: [
      'stakeholder-map',
      'interview-planner',
      'survey-checker',
      'readout-builder',
      'release-notes',
      'data-request',
      'dashboard-planner',
      'finding-writer',
    ],
  },
];

// The groups, each with its own items. idOf: gives the id of the tool an item is
// about. A group without any is left out.
export const inGroups = (items, idOf) =>
  groups
    .map((group) => ({
      ...group,
      items: group.tools.flatMap((id) =>
        items.filter((item) => idOf(item) === id),
      ),
    }))
    .filter((group) => group.items.length > 0);

// The tool whose own page this is. Not its guide, and not the page with samples.
export const toolAt = (path) =>
  tools.find((tool) => toolPath(tool) === path.replace(/\/+$/, ''));

// Those that are open to visitors.
export const readyTools = tools.filter(({ available }) => available);
