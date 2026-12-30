import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { tools as registry } from './registry.js';

const here = new URL('./', import.meta.url);
// A tool that is "Coming soon" may not have its template yet.
const waiting = registry.filter((tool) => !tool.available).map(({ id }) => id);
const hasTemplate = (name) =>
  readdirSync(new URL(`${name}/`, here)).some((file) =>
    file.startsWith('template.'),
  );
const tools = readdirSync(here).filter(
  (name) =>
    existsSync(new URL(`${name}/index.jsx`, here)) &&
    (!waiting.includes(name) || hasTemplate(name)),
);

// The files inside a workbook or document, as { name: text }.
function unzip(bytes) {
  const files = {};
  const end = bytes.lastIndexOf('PK\x05\x06', undefined, 'latin1');
  let at = bytes.readUInt32LE(end + 16);
  for (let left = bytes.readUInt16LE(end + 10); left > 0; left -= 1) {
    const size = bytes.readUInt32LE(at + 20);
    const nameLength = bytes.readUInt16LE(at + 28);
    const start = bytes.readUInt32LE(at + 42);
    const name = bytes.toString('utf8', at + 46, at + 46 + nameLength);
    const from =
      start +
      30 +
      bytes.readUInt16LE(start + 26) +
      bytes.readUInt16LE(start + 28);
    const data = bytes.subarray(from, from + size);
    const isPacked = bytes.readUInt16LE(at + 10) === 8;
    files[name] = (isPacked ? inflateRawSync(data) : data).toString('utf8');
    at +=
      46 +
      nameLength +
      bytes.readUInt16LE(at + 30) +
      bytes.readUInt16LE(at + 32);
  }
  return files;
}

// The workbooks or documents of a tool: one, or two when previews have another.
const templatesOf = (tool) =>
  readdirSync(new URL(`${tool}/`, here)).filter((file) =>
    /^template\..*(xlsx|docx)$/.test(file),
  );

function readTemplate(tool, name = templatesOf(tool)[0]) {
  expect(name, `${tool} has no template`).toBeDefined();
  return unzip(readFileSync(new URL(`${tool}/${name}`, here)));
}

// Office writes the name of whoever saved the file, and their folder.
test.each(tools)('%s has a template with no personal details', (tool) => {
  expect(templatesOf(tool)).not.toEqual([]);
  for (const template of templatesOf(tool)) {
    const files = readTemplate(tool, template);
    const details = files['docProps/core.xml'];
    expect(details).not.toMatch(/<dc:creator>[^<]/);
    expect(details).not.toMatch(/<cp:lastModifiedBy>[^<]/);
    expect(files['docProps/app.xml']).not.toMatch(/<(Company|Manager)>[^<]/);
    const names = Object.keys(files).join('\n');
    expect(names).not.toMatch(/printerSettings|vbaProject|comments|persons/);
    expect(Object.values(files).join('\n')).not.toMatch(/absPath|[a-z]:\\/i);
  }
});

test.each([
  [
    'user-story-writer',
    ['story', 'who', 'what', 'why', 'kind', 'given', 'when', 'then'],
    'It allows,It refuses,Edge case',
  ],
  [
    'test-case-generator',
    [
      'test set',
      'rule',
      'kind',
      'set up',
      'steps',
      'test data',
      'expected result',
    ],
    'Positive,Negative,Boundary',
  ],
  [
    'traceability-matrix',
    ['matrix', 'kind', 'reference', 'text', 'links to', 'left out because'],
    'Requirement,Story,Test',
  ],
  [
    'data-profile-queries',
    [
      'table',
      'name in the database',
      'database',
      'column',
      'type',
      'needed',
      'allowed values',
      'found in',
      'not checked because',
    ],
    'Text,Number,Date,Date and time,Yes or no,Other',
  ],
  [
    'prioritization-scorer',
    [
      'ranking',
      'method',
      'reach counts',
      'option',
      'reach',
      'impact',
      'confidence',
      'effort',
      'value',
      'urgency',
      'risk',
      'job size',
      'group',
      'moscow effort',
      'why more than 60%',
      'why',
    ],
    'RICE,WSJF,MoSCoW',
  ],
  [
    'stakeholder-map',
    [
      'map',
      'person',
      'influence',
      'interest',
      'belief',
      'test',
      'result',
      'found',
      'why nobody to keep informed',
    ],
    'High,Low',
  ],
  [
    'process-map',
    [
      'map',
      'step number',
      'step',
      'who does it',
      'next',
      'if no',
      'why nothing can go wrong',
    ],
    'The next step,The end',
  ],
  [
    'kpi-cards',
    [
      'measure',
      'kind',
      'what is measured',
      'out of',
      'unit',
      'left out',
      'source',
      'one number for each',
      'better',
      'baseline',
      'baseline from',
      'target',
      'reach it by',
      'owner',
      'what could get worse',
    ],
    'Number,Share,Average,Other',
  ],
  [
    'readout-builder',
    [
      'readout',
      'as of',
      'bottom line',
      'needed from the sponsor',
      'what exactly',
      'by when',
      'fact',
      'kind',
      'who gets it',
      'for the sponsor',
      'for the team',
      'why there is no problem',
      'why only one hears about a problem',
    ],
    'Problem,Going well,Worth knowing',
  ],
  [
    'requirement-checker',
    ['list', 'requirement', 'reference', 'why it can stay'],
    null,
  ],
  [
    'decision-table',
    [
      'rule',
      'condition 1',
      'answers 1',
      'condition 2',
      'answers 2',
      'condition 3',
      'answers 3',
      'condition 4',
      'answers 4',
      'outcome',
      'when 1',
      'when 2',
      'when 3',
      'when 4',
    ],
    null,
  ],
  [
    'status-map',
    ['map', 'row', 'status', 'kind', 'from', 'to', 'who', 'when'],
    'Start,In between,End',
  ],
  [
    'access-matrix',
    [
      'matrix',
      'role',
      'thing',
      'see',
      'create',
      'change',
      'approve',
      'delete',
      'why',
    ],
    'Yes,No,N/A',
  ],
  [
    'release-forecaster',
    [
      'forecast',
      'left',
      'length',
      'start',
      'asked for',
      'row',
      'when',
      'finished',
    ],
    '1 week,2 weeks,3 weeks,4 weeks',
  ],
  [
    'story-splitter',
    [
      'title',
      'who',
      'what',
      'why',
      'row',
      'slice',
      'cut by',
      'what it gives',
      'for',
      'why it can stay',
    ],
    'Path,Rule,Data,Role,Step',
  ],
  [
    'csv-inspector',
    [
      'inspection',
      'file',
      'rows in it',
      'one row is',
      'row',
      'about',
      'found',
      'question',
      'answer',
    ],
    null,
  ],
  [
    'field-mapping',
    [
      'mapping',
      'row',
      'old field',
      'old length',
      'old codes',
      'left behind because',
      'new field',
      'required',
      'length',
      'codes',
      'comes from',
      'rule',
    ],
    'Yes,No',
  ],
  [
    'experiment-planner',
    [
      'plan',
      'what to test',
      'what you count',
      'now',
      'it should go',
      'change',
      'how sure',
      'people a day',
      'days you can wait',
      'if better',
      'if no difference',
      'if worse',
      'number to watch',
      'stop when',
    ],
    'Up,Down',
  ],
  [
    'business-case',
    [
      'case',
      'what you want',
      'if you do nothing',
      'look ahead',
      'months until it works',
      'another reason',
      'amount',
      'kind',
      'when',
      'low',
      'likely',
      'high',
      'source',
    ],
    '1 year,2 years,3 years,5 years',
  ],
  [
    'interview-planner',
    [
      'interview',
      'who you will talk to',
      'goal',
      'question',
      'for',
      'keep it because',
    ],
    null,
  ],
  [
    'data-dictionary',
    [
      'dictionary',
      'term',
      'meaning',
      'owner',
      'example',
      'codes',
      'comes from',
      'keep it because',
    ],
    null,
  ],
  [
    'go-no-go',
    [
      'checklist',
      'the way back',
      'condition',
      'kind',
      'state',
      'owner',
      'evidence',
      'waived by',
      'reason',
    ],
    'Must-have,Nice-to-have',
  ],
  [
    'risk-log',
    [
      'log',
      'because',
      'this could happen',
      'and then',
      'chance',
      'impact',
      'sign to watch for',
      'owner',
      'next step',
      'keep it because',
    ],
    'Low,Medium,High',
  ],
  [
    'raci-checker',
    [
      'chart',
      'role',
      'task',
      'does it',
      'answers for it',
      'asked first',
      'told after',
      'keep it because',
    ],
    null,
  ],
  [
    'story-map',
    [
      'map',
      'activity',
      'leave it out because',
      'step',
      'part of activity',
      'release',
      'story',
      'part of step',
      'in release',
    ],
    null,
  ],
  [
    'outcome-roadmap',
    [
      'roadmap',
      'what you will do',
      'when',
      'what it changes',
      'how you will see it',
      'keep it because',
    ],
    'Now,Next,Later',
  ],
  [
    'release-notes',
    [
      'release',
      'day or version',
      'first line',
      'change',
      'kind',
      'who notices',
      'people need to act',
      'what to do',
      'by when',
      'keep it because',
    ],
    'New,Improved,Fixed,Not in the notes',
  ],
  [
    'survey-checker',
    ['survey', 'question', 'kind', 'answers', 'keep it because'],
    'Choose one,Choose all that apply,Scale,In their own words',
  ],
  [
    'join-checker',
    [
      'join',
      'database',
      'first table',
      'one row of the first is',
      'same link twice in the first',
      'second table',
      'one row of the second is',
      'same link twice in the second',
      'kind of join',
      'column to add up',
      'filter',
      'where it goes',
      'column in the first table',
      'column in the second table',
      'empty in the first',
      'empty in the second',
      'keep it because',
    ],
    'PostgreSQL,SQL Server,MySQL',
  ],
  [
    'metric-tree',
    [
      'tree',
      'part',
      'part of',
      'value',
      'its parts',
      'source',
      'can you change it',
      'keep it because',
    ],
    'Add up,Multiply',
  ],
  [
    'chart-chooser',
    [
      'chart',
      'what people should see',
      'kind of message',
      'chart you want to use',
      'axis starts at zero',
      'two scales',
      'color alone',
      'keep it because',
      'column',
      'kind',
      'how many different',
    ],
    'Compare things,Change over time,Parts of a whole,How values are spread,How two numbers relate,A number against a target',
  ],
  [
    'data-request',
    [
      'request',
      'who is asking',
      'what you will decide',
      'who decides',
      'answers needed by',
      'what you already have',
      'why there is no decision',
      'question',
      'which part of the data',
      'keep it because',
    ],
    null,
  ],
  [
    'dashboard-planner',
    [
      'dashboard',
      'question',
      'who asks',
      'how often',
      'what they do when it changes',
      'source',
      'keep it because',
    ],
    'Every day,Every week,Every month,Every quarter,Less often',
  ],
  [
    'bug-report',
    [
      'report',
      'what happened',
      'what you expected',
      'where',
      'version and device',
      'how often',
      'anything else',
      'step',
      'keep it because',
    ],
    'Every time,Sometimes,Only once',
  ],
  [
    'finding-writer',
    [
      'finding',
      'claim',
      'how you know',
      "what it can't tell you",
      'why it matters',
      'what to do',
      'what you saw',
      'source',
    ],
    'A controlled test,Numbers we already had,People told us,We watched it happen',
  ],
  [
    'use-case-writer',
    [
      'use case',
      'who',
      'what they want',
      'what is true after',
      'row',
      'what happens',
      'who does it',
      'what else can happen',
      'at step',
      'what happens then',
      'after that',
      'back to step',
    ],
    'Goes back to a step,It ends there',
  ],
  [
    'gap-analysis',
    [
      'gap analysis',
      'part of the work',
      'how it works now',
      'how it should work',
      'how you know',
      'the gap',
      'what to do',
      'what closes it',
      'who owns it',
      'reason',
    ],
    'Close it,Leave it,There is no gap',
  ],
  [
    'uat-planner',
    [
      'test plan',
      'test days',
      'hours a day',
      'when we are done',
      'who signs off',
      'what gets tested',
      'who tests it',
      'who the tester is',
      'when',
      'test data',
      'tests',
      'minutes for one test',
      'keep it because',
    ],
    'Will use it at work,Helped build it,Someone else',
  ],
  [
    'vendor-scorecard',
    [
      'scorecard',
      'product 1',
      'product 2',
      'when you decided what matters',
      'need',
      'how much it matters',
      'score 1',
      'proof 1',
      'score 2',
      'proof 2',
    ],
    'Before any score,After some scores',
  ],
  [
    'assumption-tester',
    [
      'idea',
      'what has to be true',
      'how you know',
      "if it's wrong",
      'what you saw or heard',
      'how to test it',
      'stop if',
      'how long it takes',
      'keep it because',
    ],
    "We saw it happen,People told us,It's a guess,It turned out wrong",
  ],
  [
    'capacity-planner',
    [
      'capacity plan',
      'workdays',
      'hours in a workday',
      'room for surprises',
      'row',
      'who',
      'days off',
      'meetings',
      'other duties',
      'task',
      'size in days',
      'who does it',
      'can someone else do it',
    ],
    'Yes,No, only this person',
  ],
  [
    'backlog-health',
    [
      'backlog',
      'checked on',
      'title',
      'number',
      'size',
      'why it matters',
      'created',
      'started',
      'keep it because',
    ],
    null,
  ],
  [
    'test-result-reader',
    [
      'test result',
      'what you changed',
      'people with the old version',
      'people with the new version',
      'people you planned',
      'did anyone look before the end',
      'when you picked the main number',
      'what people did',
      'old version',
      'new version',
      'better is',
      'main number',
    ],
    "Nobody looked,Someone looked, and we kept going,We stopped because of what we saw,I don't know",
  ],
  [
    'category-cleaner',
    [
      'cleanup',
      'table',
      'column',
      'database',
      'why both names can stay',
      'spelling',
      'how often',
      'group',
    ],
    'PostgreSQL,SQL Server,MySQL',
  ],
  [
    'file-comparer',
    [
      'comparison',
      'old file',
      'new file',
      'paid and paid',
      '1.0 and 1',
      'column',
      'what to do with it',
      "why it's fine",
    ],
    'Are different,Are the same',
  ],
  [
    'csv-masker',
    [
      'plan',
      'column',
      'what to do with it',
      'made-up name',
      'looks like',
      'why it can stay',
    ],
    'Keep,Mask,Remove,Only the year,Only the year and month,Round down to 10s,Round down to 100s,Round down to 1,000s,Only the first 3 characters',
  ],
  [
    'test-data-maker',
    [
      'data set',
      'column',
      'what is in it',
      'lowest',
      'highest',
      'longest',
      'rule',
      'choices',
    ],
    'Counts up,First name,Last name,Full name,Email address,Phone number,Company,Street and number,City,ZIP code,Country,Whole number,Amount,Date,Date and time,Yes or no,One from a list,Sentence',
  ],
  [
    'table-diagram',
    [
      'diagram',
      'table',
      'column',
      'key',
      'links to',
      'kind of link',
      "why it's fine",
    ],
    'No,Key',
  ],
  [
    'window-function-builder',
    [
      'query',
      'what you want',
      'table',
      'column with the number',
      'start again',
      'start again for each',
      'ties',
      'column',
      'which comes first',
    ],
    'A running total,A rank,The row before,A moving average,A share of the total',
  ],
  [
    'query-checker',
    ['query', 'database', 'line', "why that's fine"],
    'PostgreSQL,SQL Server,MySQL',
  ],
  [
    'formula-explainer',
    ['name', 'for', 'version', 'copy it', 'formula'],
    'Excel,Google Sheets',
  ],
  [
    'lookup-builder',
    [
      'name',
      'for',
      'how',
      'first cell',
      'match in first',
      'column in first',
      'number or text in first',
      'sheet',
      'second cell',
      'match in second',
      'column in second',
      'number or text in second',
      'last row',
      'bring back',
      'column',
      'when nothing is found',
      'keep it because',
    ],
    'Excel,Google Sheets',
  ],
  [
    'conditional-formula',
    [
      'name',
      'for',
      'column 1',
      'kind 1',
      'cell 1',
      'column 2',
      'kind 2',
      'cell 2',
      'condition 1',
      'condition 2',
      'answer',
      'otherwise',
      "that's fine because",
    ],
    'Excel,Google Sheets',
  ],
  [
    'column-fixer',
    [
      'name',
      'for',
      'kind',
      'first',
      'decimals',
      'how we know',
      'two-digit years',
      'first cell',
      'left because',
      'how many',
      'leave them because',
    ],
    'Excel,Google Sheets',
  ],
  [
    'pivot-planner',
    [
      'name',
      'for',
      'question',
      'measure',
      'of',
      'for each',
      'side by side',
      'date',
      'by',
      'only where',
      'is',
      'column',
      'kind',
      'column is',
      'finding',
      "that's fine because",
    ],
    'Excel,Google Sheets',
  ],
  [
    'formula-error',
    [
      'name',
      'for',
      'error',
      'in cell',
      'formula',
      'the cause',
      'what fixed it',
    ],
    'Excel,Google Sheets',
  ],
  [
    'definition-of-done',
    [
      'checklist',
      'what has to be true',
      'who checks it',
      'how you can tell',
      'keep it because',
      "why it's this long",
    ],
    null,
  ],
  [
    'scope-line',
    [
      'scope',
      'what it is',
      'in or out',
      'why',
      'who agreed',
      'who was told',
      'decide by',
      'keep it because',
      'why nothing is out',
    ],
    'In,Out,Out for now,Undecided',
  ],
  [
    'quality-requirements',
    [
      'product',
      'topic',
      'is it needed?',
      'what is needed',
      'how to measure it',
      'who asked for it',
      'reason',
    ],
    'Speed,Load,Uptime,Recovery,Security,Privacy,Access for everyone,Ease of use,Devices,Upkeep,Something else',
  ],
  [
    'data-lineage',
    [
      'map',
      'name',
      'what it is',
      'gets its numbers from',
      'what happens here',
      'who owns it',
      "how it's updated",
      'keep it because',
    ],
    'Source,In between,Report',
  ],
  [
    'timeline-builder',
    [
      'timeline',
      'row',
      'event',
      'start',
      'end',
      'lane',
      'detail',
      'color',
      'keep it because',
      'one thing at a time',
    ],
    'Green,Blue,Purple,Red,Orange,Yellow,Brown,Gray',
  ],
  [
    'sql-translator',
    ['translation', 'database', 'row', 'line', 'spaces in front'],
    'PostgreSQL,SQL Server,MySQL',
    'template.xlsx',
  ],
  [
    'sql-translator',
    [
      'translation',
      'starts from',
      'database',
      'question',
      'row',
      'line',
      'spaces in front',
      'table',
      'one row is',
      'column',
      'type',
      'key',
      'links to',
      'also called',
      'values it can have',
      'your words',
      'read as',
    ],
    'SQL,A question',
    'template.words.xlsx',
  ],
])('%s has a template import can read', (tool, columns, kinds, name) => {
  const files = readTemplate(tool, name);
  const words = [
    ...files['xl/sharedStrings.xml'].matchAll(/<si><t[^>]*>([^<]*)<\/t>/g),
  ].map(([, text]) => text);
  const sheet = files['xl/worksheets/sheet1.xml'];
  const cells = [...sheet.matchAll(/<c [^>]*t="s"[^>]*><v>(\d+)<\/v>/g)];
  expect(cells.map(([, index]) => words[index])).toEqual(columns);
  if (kinds) expect(sheet).toContain(`"${kinds}"`);
});

test('the template of the live SQL translator tells of nothing that only previews have', () => {
  const live = readFileSync(
    new URL('sql-translator/template.live.js', here),
    'utf8',
  );
  expect(live).toContain("'./template.xlsx?url&inline'");
  const files = readTemplate('sql-translator', 'template.xlsx');
  expect(Object.values(files).join('\n')).not.toMatch(
    /question|starts from|read as|also called/i,
  );
});
