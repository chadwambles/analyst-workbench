// Checks a tool's spec and writes its starter files. See SKILL.md.
// Usage, from the project folder: node .claude/skills/add-tool/create.js <tool-id> [--check]

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { toMarkdown } from '../../../src/lib/sheet/out.js';
import { createItem, newRow } from '../../../src/lib/sheet/work.js';
import { tools } from '../../../src/tools/registry.js';

const lower = (text) => text[0].toLowerCase() + text.slice(1);
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const listOf = (text) => text.split(',').map((name) => name.trim());

const sectionsOf = (text, marks) =>
  text.split(new RegExp(`^(?=${marks} )`, 'm')).map((section) => {
    const [heading, ...lines] = section.split('\n');
    return {
      heading: heading.replace(/^#+ /, '').trim(),
      body: lines.join('\n'),
    };
  });

// "wayOut" as "way out", and "stories" as "story".
const inWords = (part) => part.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`);
const singular = (words) => words.replace(/ies$/, 'y').replace(/s$/, '');

// A part as the Data section has it: "string, up to 80 characters", or its
// choices, such as "empty, low or high".
function shapeOf(name, words) {
  const limit = words.match(/up to (\d+)/)?.[1];
  if (limit) return { name, limit: Number(limit) };
  const choices = words
    .split(/, | or /)
    .filter((choice) => /^[a-z]\w*$/i.test(choice) && choice !== 'empty');
  return choices.length > 1
    ? {
        name,
        choices: Object.fromEntries(
          choices.map((choice) => [choice, capital(inWords(choice))]),
        ),
      }
    : { name, limit: 200 };
}

// The item of the Data section as { key, fields, tables }, or undefined.
// columns: the CSV columns that are typed in, which name the parts in order.
function dataOf(spec, columns = []) {
  const text = spec.match(/^## Data$[^]*?^```\n([^]*?)^```/m)?.[1];
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return undefined;
  }
  const key = Object.keys(data).find((name) => Array.isArray(data[name]));
  const parts = (one = {}) =>
    Object.entries(one).filter(
      ([part]) => !['id', 'title', 'updatedAt'].includes(part),
    );
  const all = parts(data[key]?.[0]);
  const isTable = ([, value]) => Array.isArray(value);
  const tables = all.filter(isTable);
  const fields = all.filter((one) => !isTable(one));
  const count =
    fields.length + tables.flatMap(([, [row]]) => parts(row)).length;
  const isNamed = columns.length === count;
  const names = isNamed ? [...columns] : [];
  const shapesOf = (list) =>
    Object.fromEntries(
      list.map(([part, words]) => [
        part,
        shapeOf(names.shift() ?? inWords(part), String(words)),
      ]),
    );
  return {
    key,
    isNamed,
    fields: shapesOf(fields),
    tables: Object.fromEntries(
      tables.map(([name, [row]]) => [
        name,
        {
          item: singular(inWords(name)),
          items: inWords(name),
          limit: 100,
          parts: shapesOf(parts(row)),
        },
      ]),
    ),
  };
}

// Everything the starter files need from a spec. A part that is not found is
// undefined.
function readSpec(spec) {
  const get = (pattern) => spec.match(pattern)?.[1].trim();
  const rules = [...spec.matchAll(/^### (R\d+\. .*)$/gm)].map(([, r]) => r);
  const statusTable = spec.match(/^### R1\.[^]*?(?=^##)/m)?.[0] ?? '';
  const columns = get(/^\| Download CSV \|.*Columns: ([^|.]+)/m);
  const required = get(/Required columns?: ([^.]+)\./);
  const worked = get(/because the tool works them out: ([^.]+)\./);
  const all = columns && listOf(columns);
  const ignored = worked?.split(/, (?:and )?| and /) ?? [];
  const typed = all?.filter(
    (name, index) =>
      index > 0 &&
      name !== 'row' &&
      !name.endsWith(' number') &&
      !ignored.includes(name),
  );
  return {
    name: get(/^# Spec: (.+)$/m),
    rules,
    item: get(/^### R1\. Status of an? (.+)$/m),
    items: get(/An "Import ([^"]+)" button/),
    data: dataOf(spec, typed),
    statuses: [...statusTable.matchAll(/^\| \d+ \|.*\| "([^"]+)" \|$/gm)].map(
      ([, words]) => words,
    ),
    columns: all,
    required: required && listOf(required),
    task: get(/Teach your own AI agent to (.+?) the way this tool does/),
    skillName: get(/Downloads `([a-z0-9-]+)\.zip`/),
  };
}

function criteriaOf(spec) {
  const all = sectionsOf(spec, '##').find(
    ({ heading }) => heading === 'Acceptance criteria',
  );
  return sectionsOf(all?.body ?? '', '###').flatMap(({ heading, body }) =>
    [...body.matchAll(/^- \*\*AC-(\d+) \((\w+)\)\*\* (.*)$/gm)].map(
      ([, number, , text]) => ({ number: Number(number), text, heading }),
    ),
  );
}

const PARTS = {
  name: 'the name of the tool in its first line, "# Spec: ..."',
  item: 'what one item is called, in the heading "R1. Status of a ..."',
  items: 'the "Import ..." button in the Import section',
  data: 'the items in the Data section, in one block that can be read as JSON',
  columns: 'the CSV columns in the Exports table, after "Columns:"',
  required: 'the "Required columns:" in the Import section',
  task: 'the line "Teach your own AI agent to ... the way this tool does."',
  skillName: 'the name of the zip under "Download skill"',
};

// Why the tool can't be started yet, in words. An empty list means it can.
export function findProblems(id, { spec, plan }) {
  const tool = tools.find((one) => one.id === id);
  if (tool?.available) return [`${tool.name} is already on the site.`];
  if (!spec) {
    return [
      `There is no specs/${id}.md. Check the spelling, or write one from specs/_template.md and have it approved.`,
    ];
  }

  const problems = [];
  if (!/^Status: approved\b/m.test(spec)) {
    problems.push('The spec is not approved. Its status has to say so.');
  }
  if (!spec.includes(`Tool id: \`${id}\``)) {
    problems.push(`The spec does not say "Tool id: \`${id}\`".`);
  }
  if (/^>|\[(items?|an item|tool-id|n|columns?.*?|skill-name)\]/im.test(spec)) {
    problems.push('Parts of the template are not filled in yet.');
  }

  const criteria = criteriaOf(spec);
  const headings = sectionsOf(spec, '##').map(({ heading }) => heading);
  for (const name of ['Import', 'Agent instructions and skill']) {
    if (!headings.includes(name)) {
      problems.push(`The spec has no "${name}" section.`);
    }
    if (!criteria.some(({ heading }) => heading.startsWith(name))) {
      problems.push(`"${name}" has no acceptance criteria.`);
    }
  }
  if (criteria.some(({ number }, index) => number !== index + 1)) {
    problems.push('The criteria are not numbered AC-1 onward with no gaps.');
  }

  for (const heading of new Set(criteria.map((one) => one.heading))) {
    const step = heading.match(/\(step ([\d.]+)\)$/)?.[1];
    const row = `| ${step} `;
    if (!step) {
      problems.push(
        `The criteria under "${heading}" don't say their step, such as "(step 4.6)".`,
      );
    } else if (!plan.split('\n').some((line) => line.startsWith(row))) {
      problems.push(`PLAN.md has no step ${step}, for "${heading}".`);
    }
  }

  const found = readSpec(spec);
  for (const [part, where] of Object.entries(PARTS)) {
    if (!found[part]) problems.push(`The spec is missing ${where}.`);
  }
  if (found.statuses.at(-1) !== 'Ready') {
    problems.push('The last status in R1 has to be "Ready".');
  }
  if (found.data && Object.keys(found.data.tables).length === 0) {
    problems.push(
      'The items in the Data section hold no list of rows. The shared parts for a new tool need one.',
    );
  }
  const extra = found.required?.filter((c) => !found.columns?.includes(c));
  if (extra?.length) {
    problems.push(`Required, but not a CSV column: ${extra.join(', ')}.`);
  }
  return problems;
}

// The starter files, as { path: text }. Together they are a small tool that
// works, so every check passes from the start.
export function starterFiles(id, spec) {
  const { name, item, items, data, columns, skillName, task, rules, statuses } =
    readSpec(spec);
  // "KPI cards" keeps its capitals in the middle of a sentence.
  const toolName = /^[A-Z]{2}/.test(name) ? name : lower(name);
  const code = (value) => JSON.stringify(value);
  const Name = id.split('-').map(capital).join('');
  const folder = `src/tools/${id}`;
  const [table] = Object.keys(data.tables);
  const { items: rows, parts } = data.tables[table];
  const [first] = Object.keys(parts);
  const labels = Object.fromEntries(
    Object.entries(parts).map(([part, shape]) => [
      part,
      { label: capital(shape.name) },
    ]),
  );
  const names = {
    key: data.key,
    item,
    items,
    untitled: `Untitled ${item}`,
    column: columns[0],
    example: 'My first one',
    fields: data.fields,
    tables: data.tables,
  };
  const [none, ...others] = statuses.slice(0, -1);
  // Two items: one with a row, and an empty one.
  const made = (number, title) => ({
    ...createItem(names, `sample-${number}`, '2027-03-01T09:00:00.000Z'),
    title,
  });
  const { choices } = parts[first];
  const words = choices ? Object.keys(choices)[0] : 'Some words';
  const example = {
    ...made(1, names.example),
    [table]: [newRow(names, table, 'sample-1-1', { [first]: words })],
  };
  const sample = {
    [data.key]: [example, made(2, 'Empty one')],
    selectedId: null,
  };

  return {
    [`${folder}/logic.js`]: `// The rules from specs/${id}.md.
// src/lib/sheet/ holds, saves, exports and imports the ${items}.

// R1. In order. The first one that fits wins.
// TO WRITE: ${others.join('. ') || 'nothing more'}.
export const STATUS = { none: ${code(none)}, ready: 'Ready' };

// R3. What to do next, or null when it is Ready.
export function nextStep(item) {
  if (item.${table}.length > 0) return null;
  return { message: ${code(none)}, action: ${code(none)}, goTo: ${code(table)} };
}

// R4.
export const counts = ({ ${table} }) => [
  { id: 'all', count: ${table}.length, words: ${code(rows)} },
];

export const sheet = {
  ...${code(names)},
${data.isNamed ? '' : '  // TO WRITE: the name of each part, as the CSV columns of the spec have it.\n'}  // TO WRITE: worked, the columns that the tool works out. See lib/sheet/out.js.
  ready: STATUS.ready,
  status: (item) => (nextStep(item) ? STATUS.none : STATUS.ready),
};
`.replace(`...${code(names)},`, `${code(names).slice(1, -1)},`),
    [`${folder}/logic.test.js`]: `import { expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { nextStep, sheet, STATUS } from './logic.js';

const empty = createItem(sheet, 'a', '2027-05-20T09:00:00.000Z');

test('an empty one says what it needs', () => {
  expect(sheet.status(empty)).toBe(STATUS.none);
  expect(nextStep(empty).goTo).toBe(${code(table)});
});

// Write these first, then the code. Remove the ones that are not about logic.
${rules.map((rule) => `test.todo(${code(rule)});`).join('\n')}
`,
    [`${folder}/exchange.test.js`]: `import { expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { sheet } from './logic.js';
import sample from './sample.json';

const titles = ({ found }) => found.map(({ title }) => title);
const all = sample[sheet.key].map(({ title }) => title);

test('a CSV and copied text come back', () => {
  const csv = toCsv(csvColumns(sheet), csvRows(sheet, sample));
  expect(titles(fromCsv(sheet, csv))).toEqual(all);
  const text = sample[sheet.key].map((one) => toMarkdown(sheet, one)).join('\\n');
  expect(titles(fromText(sheet, text))).toEqual(all);
});

test('the CSV has the columns of the spec, in order', () => {
  expect(csvColumns(sheet)[0].label).toBe(${code(columns[0])});
});
test.todo(${code(`the columns are: ${columns.join(', ')}`)});
test.todo('every limit, and one past it, is right');
`,
    [`${folder}/index.jsx`]: `import SheetTool from '../../components/SheetTool.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

// See SheetTool for all it can have.
const VIEW = {
  name: ${code(name)},
  titleLabel: ${code(`Name of the ${item}`)},
  csvName: ${code(`${items.replace(/[^a-z]+/gi, '-')}.csv`)},
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: { heading: 'TO WRITE', text: 'TO WRITE' },
  skill: { text: skill, task: ${code(task)}, item: ${code(`a ${item}`)} },
  nextStep,
  counts,
  layout: [
    // TO WRITE: the fields, the other tables and the tool's own parts.
    {
      table: ${code(table)},
      heading: ${code(capital(rows))},
      columns: ${code(labels)},
    },
  ],
};

export default function ${Name}(props) {
  return <SheetTool toolId=${code(id)} sheet={sheet} view={VIEW} {...props} />;
}
`,
    [`${folder}/sample.json`]: `${JSON.stringify(sample, null, 2)}\n`,
    [`${folder}/Sample.jsx`]: `import sample from './sample.json';
import ${Name} from './index.jsx';

// The tool with invented ${items} in it, for trying things out. It is saved apart
// from the visitor's own ${items}.
// TO WRITE: about 12 in sample.json, a finished one first, and every status.
export default function Sample() {
  return <${Name} saveAs=${code(`${id}-sample`)} samples={sample} />;
}
`,
    [`${folder}/Guide.jsx`]: `import GuidePage from '../../components/GuidePage.jsx';
import resources from './resources.js';

export default function Guide() {
  return (
    <GuidePage
      text={resources.guide}
      toolName={resources.toolName}
      toolPath=${code(`/tools/${id}`)}
      template={resources.template}
    />
  );
}
`,
    [`${folder}/saved.js`]: `import { savedSheet } from '../../lib/sheet/saved.js';
import { sheet } from './logic.js';

export default savedSheet(sheet);
`,
    [`${folder}/resources.js`]: `import guide from './guide.md?raw';
// TO WRITE: make template.xlsx, and use this line in place of the empty address.
// Inline, because Vercel gives a separate file its own name on download.
// import template from './template.xlsx?url&inline';
const template = '';

export default {
  toolId: ${code(id)},
  toolName: ${code(toolName)}, // As it reads in the middle of a sentence.
  guide,
  template: {
    name: ${code(`${capital(item)} template`)},
    format: 'Excel file',
    href: template,
    fileName: ${code(`${item.toLowerCase().replace(/[^a-z]+/g, '-')}-template.xlsx`)},
  },
};
`,
    [`${folder}/SKILL.md`]: `---
name: ${skillName}
description: TO WRITE. What it does, then "Use when someone asks for ...". At most 200 characters.
---

# ${name}

TO WRITE: one or two sentences that tell the agent to ${task}, and what the work needs before it counts as ready.

## What to do

1. Read what I give you: notes, a request, a ticket, an email, or a rough idea.
2. If something you need is missing, ask me before you write. Ask no more than three questions, all at once.
3. TO WRITE: the work itself.
4. Go through the status list below and fix what you can before you answer.

## Rules

- Do not invent facts. If you need a number, date, role or rule I did not give you, use your best guess and list it under "Please confirm".
- Use plain words.
- TO WRITE: the tool's own rules and length limits.

## Format

Put the ${items} in one code block, exactly like this, with nothing else inside it:

\`\`\`
${toMarkdown(names, example).trim()}
\`\`\`

TO WRITE: a better example. It has to be Ready.

## After the code block

1. Give each ${item} a status. Use the first one that fits:
${statuses.map((status) => `   - ${status}`).join('\n')}
2. Under "Please confirm", list every guess you made. If you made none, say so.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my notes, unless I have already given them to you.
`,
    [`${folder}/guide.md`]: `# TO WRITE: the one idea this tool insists on

TO WRITE: two minutes to read. The problem, an example, and how to do it well.

## How to add a skill

Upload the zip as it is, or unzip it into your agent's skills folder. The steps change, so follow your agent's own help page.

${readFileSync('src/tools/user-story-writer/guide.md', 'utf8')
  .split('\n')
  .filter((line) => /^- \[.*\]\(https:/.test(line))
  .join('\n')}
`,
    [`e2e/${id}.spec.js`]: `import { test } from '@playwright/test';

// Every criterion in specs/${id}.md. When you write one, change test.fixme to
// test and put what it checks after the number. What works the same in every tool
// of this kind is in sheet.js, such as check.deleteItem(page).
${criteriaOf(spec)
  .map(
    ({ number, text }) =>
      `\n// ${text}\ntest.fixme('AC-${number}: to write', async () => {});`,
  )
  .join('\n')}
`,
  };
}

async function run([id = '', option]) {
  const read = (path) =>
    existsSync(path) ? readFileSync(path, 'utf8').replace(/\r\n/g, '\n') : '';
  const spec = read(`specs/${id}.md`);
  const problems = findProblems(id, { spec, plan: read('PLAN.md') });
  const files = problems.length === 0 ? starterFiles(id, spec) : {};
  for (const path of Object.keys(files)) {
    if (existsSync(path)) problems.push(`${path} is already there.`);
  }
  if (problems.length > 0) {
    console.error(
      `Not started. Nothing was written.\n- ${problems.join('\n- ')}`,
    );
    process.exitCode = 1;
    return;
  }
  if (option === '--check') return console.log('Ready to start.');
  for (const [path, text] of Object.entries(files)) {
    const isCode = /\.jsx?$/.test(path);
    const settings = { ...(await resolveConfig(path)), filepath: path };
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, isCode ? await format(text, settings) : text);
    console.log(`Made ${path}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await run(process.argv.slice(2));
}
