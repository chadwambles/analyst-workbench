// Every tool, in the order it has on the site: what it is called, its guide, and
// its template with the name of the file. Written out here, so that the tests
// notice when the site shows something else.
const ALL = [
  [
    'User story writer',
    'Why every story needs a check that refuses',
    'user story template',
    'user-story-template.xlsx',
  ],
  [
    'Requirement checker',
    'Fast is not a requirement',
    'requirements template',
    'requirements-template.xlsx',
  ],
  [
    'Story splitter',
    'Cut the cake, not the layers',
    'story splitting template',
    'story-splitting-template.xlsx',
  ],
  [
    'Story map',
    "A list of stories doesn't show you what is missing",
    'story map template',
    'story-map-template.xlsx',
  ],
  [
    'Test case generator',
    'Why every limit needs a test on each side',
    'test case template',
    'test-case-template.xlsx',
  ],
  [
    'Traceability matrix',
    'Why every story needs someone who asked for it',
    'matrix template',
    'matrix-template.xlsx',
  ],
  [
    'Bug report writer',
    '"It doesn\'t work" is only the start',
    'bug report template',
    'bug-report-template.xlsx',
  ],
  [
    'Use case writer',
    'What if the card is declined?',
    'use case template',
    'use-case-template.xlsx',
  ],
  [
    'UAT planner',
    "The people who built it can't test it for you",
    'UAT plan template',
    'uat-plan-template.xlsx',
  ],
  [
    'Backlog health check',
    'Nobody will miss item 214',
    'backlog template',
    'backlog-template.xlsx',
  ],
  [
    'Definition of done',
    'Done, except for one thing',
    'definition of done template',
    'definition-of-done-template.xlsx',
  ],
  [
    'Quality requirements',
    'Nobody asked for it, and everyone expects it',
    'quality requirements template',
    'quality-requirements-template.xlsx',
  ],
  [
    'Process map',
    'Half the process is what happens when it goes wrong',
    'process map template',
    'process-map-template.xlsx',
  ],
  [
    'Decision table',
    'The case nobody decided',
    'decision table template',
    'decision-table-template.xlsx',
  ],
  [
    'Status map',
    'What must be refused',
    'status map template',
    'status-map-template.xlsx',
  ],
  [
    'Access matrix',
    'Who can do what',
    'access matrix template',
    'access-matrix-template.xlsx',
  ],
  [
    'RACI checker',
    'Two people in charge is nobody in charge',
    'RACI chart template',
    'raci-chart-template.xlsx',
  ],
  [
    'Gap analysis',
    '"We need a new system" is not a gap',
    'gap analysis template',
    'gap-analysis-template.xlsx',
  ],
  [
    'Prioritization scorer',
    'Why every score needs a reason',
    'ranking template',
    'ranking-template.xlsx',
  ],
  [
    'Business case',
    'One guess decides it',
    'business case template',
    'business-case-template.xlsx',
  ],
  [
    'Outcome roadmap',
    'Nobody wants your feature. They want what it does for them',
    'outcome roadmap template',
    'outcome-roadmap-template.xlsx',
  ],
  [
    'Timeline builder',
    'Which date is wrong?',
    'timeline template',
    'timeline-template.xlsx',
  ],
  [
    'Release forecaster',
    'When will it be done?',
    'release forecast template',
    'release-forecast-template.xlsx',
  ],
  [
    'Risk log',
    'Budget is not a risk',
    'risk log template',
    'risk-log-template.xlsx',
  ],
  [
    'Go or no-go checklist',
    'Done, according to whom?',
    'go or no-go checklist template',
    'go-no-go-template.xlsx',
  ],
  [
    'Vendor scorecard',
    'Decide what you need before the demo',
    'vendor scorecard template',
    'vendor-scorecard-template.xlsx',
  ],
  [
    'Assumption tester',
    'Test the guess that scares you',
    'assumption template',
    'assumption-template.xlsx',
  ],
  [
    'Capacity planner',
    'Ten workdays are not ten days of work',
    'capacity plan template',
    'capacity-plan-template.xlsx',
  ],
  [
    'Scope line',
    'We thought that was included',
    'scope template',
    'scope-template.xlsx',
  ],
  [
    'CSV inspector',
    'Ask before you fix it',
    'data question template',
    'data-question-template.xlsx',
  ],
  [
    'Data dictionary',
    'Two people, one word, two numbers',
    'data dictionary template',
    'data-dictionary-template.xlsx',
  ],
  [
    'Field mapping',
    'The field nobody talks about',
    'field mapping template',
    'field-mapping-template.xlsx',
  ],
  [
    'Category cleaner',
    'NY, N.Y. and New York walk into a report',
    'category cleanup template',
    'category-cleanup-template.xlsx',
  ],
  [
    'File comparer',
    'The total is right. The rows are not.',
    'file comparison template',
    'file-comparison-template.xlsx',
  ],
  // The CSV masker is "Coming soon", so it has no links.
  [
    'Test data maker',
    'It worked for John Smith',
    'test data template',
    'test-data-template.xlsx',
  ],
  [
    'Data lineage map',
    'Where does that number come from?',
    'data lineage template',
    'data-lineage-template.xlsx',
  ],
  [
    'Data profile queries',
    'Why every column needs a rule that can fail',
    'columns template',
    'columns-template.xlsx',
  ],
  [
    'Join checker',
    'Sales went up 40 percent overnight. Nobody had sold anything',
    'join check template',
    'join-check-template.xlsx',
  ],
  [
    'Table diagram',
    'Which table has the customer?',
    'table diagram template',
    'table-diagram-template.xlsx',
  ],
  [
    'Window function builder',
    'The answer was different on Tuesday',
    'window function template',
    'window-function-template.xlsx',
  ],
  [
    'Query checker',
    'It ran without an error',
    'query check template',
    'query-check-template.xlsx',
  ],
  [
    'SQL translator',
    'Read it out loud',
    'SQL translation template',
    'sql-translation-template.xlsx',
  ],
  [
    'Formula explainer',
    'The formula nobody dares to touch',
    'formula list template',
    'formula-list-template.xlsx',
  ],
  [
    'Formula error helper',
    "The cell isn't being rude",
    'formula error template',
    'formula-error-template.xlsx',
  ],
  [
    'Lookup builder',
    'The value is in the other list',
    'lookup template',
    'lookup-template.xlsx',
  ],
  [
    'Conditional formula builder',
    'What about exactly 100?',
    'rules template',
    'rules-template.xlsx',
  ],
  [
    'Date and number fixer',
    'Is that March or April?',
    'column template',
    'column-template.xlsx',
  ],
  [
    'Pivot planner',
    'What goes where in a pivot table?',
    'pivot template',
    'pivot-template.xlsx',
  ],
  [
    'Workbook checker',
    '"I only changed one number"',
    'workbook check template',
    'workbook-check-template.xlsx',
  ],
  [
    'Formula converter',
    'The query ran. The number was wrong',
    'formula conversion template',
    'formula-conversion-template.xlsx',
  ],
  [
    'Prompt checker',
    "Your prompt isn't bad. It's half of a conversation",
    'prompt list template',
    'prompt-list-template.xlsx',
  ],
  [
    'Safe to paste',
    "The name is easy. The rest of the story isn't",
    'word list template',
    'word-list-template.xlsx',
  ],
  [
    'AI answer checker',
    'The sentence that sounds right is the one to check',
    'answer checklist template',
    'answer-checklist-template.xlsx',
  ],
  [
    'Agent instructions writer',
    'An agent does what you wrote, not what you meant',
    'instruction set template',
    'instruction-set-template.xlsx',
  ],
  [
    'AI fit check',
    'First ask what a mistake costs',
    'AI fit check template',
    'ai-fit-check-template.xlsx',
  ],
  [
    'AI test set builder',
    'Write down what right is, before you ask',
    'AI test set builder template',
    'ai-test-set-check-template.xlsx',
  ],
  [
    'AI feature requirements',
    'What happens when the AI is wrong?',
    'AI feature requirements template',
    'ai-requirements-template.xlsx',
  ],
  [
    'AI cost estimator',
    'The price of one answer is the small number',
    'AI cost estimator template',
    'ai-cost-estimator-template.xlsx',
  ],
  [
    'KPI cards',
    'A target can be met while things get worse',
    'KPI card template',
    'kpi-card-template.xlsx',
  ],
  [
    'Metric tree',
    'Nobody can change "sales." They can change what drives it',
    'metric tree template',
    'metric-tree-template.xlsx',
  ],
  [
    'Experiment planner',
    'Would the result change anything?',
    'test plan template',
    'test-plan-template.xlsx',
  ],
  [
    'Chart chooser',
    'Nobody ever said "I wish this pie had more slices"',
    'chart plan template',
    'chart-plan-template.xlsx',
  ],
  [
    'Test result reader',
    'It was ahead on Tuesday',
    'test result template',
    'test-result-template.xlsx',
  ],
  [
    'Stakeholder map',
    'What you think about people is a guess',
    'map template',
    'map-template.xlsx',
  ],
  [
    'Interview planner',
    'Would you use it?',
    'interview template',
    'interview-template.xlsx',
  ],
  [
    'Survey checker',
    '94 percent said the visit was great. We had asked "How great was your visit?"',
    'survey template',
    'survey-template.xlsx',
  ],
  [
    'Readout builder',
    'Two versions, one story',
    'readout template',
    'readout-template.xlsx',
  ],
  [
    'Release notes',
    '"Various bug fixes and improvements" tells nobody anything',
    'release notes template',
    'release-notes-template.xlsx',
  ],
  [
    'Data request form',
    '"All the data" is not a question',
    'data request template',
    'data-request-template.xlsx',
  ],
  [
    'Dashboard planner',
    'Nobody needs a chart just to look at',
    'dashboard plan template',
    'dashboard-plan-template.xlsx',
  ],
  [
    'Finding writer',
    'Say what you saw, not what you think caused it',
    'finding template',
    'finding-template.xlsx',
  ],
];

export const NAMES = ALL.map(([name]) => name);

// On the home page and in the left rail with "Coming soon", without a link.
export const SOON = [{ name: 'CSV masker', after: 'File comparer' }];

// The headings, each with how many of the tools above are under it.
let before = 0;
export const GROUPS = [
  ['Stories and tests', 12],
  ['Rules and processes', 6],
  ['Planning', 11],
  ['Data files', 7],
  ['SQL', 6],
  ['Spreadsheets', 8],
  ['Working with AI', 8],
  ['Measuring', 5],
  ['People and updates', 8],
].map(([name, count]) => {
  const start = before;
  before += count;
  const own = NAMES.slice(start, before);
  const soon = SOON.filter(({ after }) => own.includes(after));
  // All that a heading shows, in order. tools: those that open.
  const shown = own.flatMap((one) => [
    one,
    ...soon.filter(({ after }) => after === one).map((tool) => tool.name),
  ]);
  return { name, start, tools: own, shown };
});

// The name as it reads in the middle of a sentence.
export const inSentence = (name) => {
  // The tool, and not the notes it makes.
  if (name === 'Release notes') return 'release notes tool';
  if (name === 'Quality requirements') return 'quality requirements tool';
  if (['Safe to paste', 'AI feature requirements'].includes(name))
    return `${name} tool`;
  return /^([A-Z]{3}|AI )/.test(name)
    ? name
    : name[0].toLowerCase() + name.slice(1);
};

export const GUIDES = ALL.map(
  ([name, guide]) => `${guide}For the ${inSentence(name)}.`,
);

export const TEMPLATES = ALL.map(([name, , template, fileName]) => ({
  words: `Excel file, for the ${inSentence(name)}.`,
  link: `Download the ${template}`,
  fileName,
}));
