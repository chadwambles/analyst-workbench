// Checks a tool's spec and writes its starter files. See SKILL.md.
// Usage, from the project folder: node .claude/skills/add-tool/create.js <tool-id> [--check]

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { format, resolveConfig } from 'prettier';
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

// Everything the starter files need from a spec. A part that is not found is
// undefined.
function readSpec(spec) {
  const get = (pattern) => spec.match(pattern)?.[1].trim();
  const rules = [...spec.matchAll(/^### (R\d+\. .*)$/gm)].map(([, r]) => r);
  const statusTable = spec.match(/^### R1\.[^]*?(?=^##)/m)?.[0] ?? '';
  const columns = get(/^\| Download CSV \|.*Columns: ([^|.]+)/m);
  const required = get(/Required columns: ([^.]+)\./);
  return {
    rules,
    item: get(/^### R1\. Status of an? (.+)$/m),
    items: get(/An "Import ([^"]+)" button/),
    dataKey: get(/^ {2}"(\w+)": \[$/m),
    statuses: [...statusTable.matchAll(/^\| \d+ \|.*\| "([^"]+)" \|$/gm)].map(
      ([, words]) => words,
    ),
    columns: columns && listOf(columns),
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
  item: 'what one item is called, in the heading "R1. Status of a ..."',
  items: 'the "Import ..." button in the Import section',
  dataKey: 'the list of items in the Data section',
  columns: 'the CSV columns in the Exports table, after "Columns:"',
  required: 'the "Required columns:" in the Import section',
  task: 'the line "Teach your own AI agent to ... the way this tool does."',
  skillName: 'the name of the zip under "Download skill"',
};

// Why the tool can't be started yet, in words. An empty list means it can.
export function findProblems(id, { spec, plan }) {
  const tool = tools.find((one) => one.id === id);
  if (!tool) {
    return [`"${id}" is not in src/tools/registry.js. Check the spelling.`];
  }
  if (tool.available) return [`${tool.name} is already on the site.`];
  if (!spec) {
    return [
      `There is no specs/${id}.md. Write one from specs/_template.md and have it approved.`,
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
  const extra = found.required?.filter((c) => !found.columns?.includes(c));
  if (extra?.length) {
    problems.push(`Required, but not a CSV column: ${extra.join(', ')}.`);
  }
  return problems;
}

// The starter files, as { path: text }.
export function starterFiles(id, spec) {
  const { name } = tools.find((tool) => tool.id === id);
  // "KPI cards" keeps its capitals in the middle of a sentence.
  const toolName = /^[A-Z]{2}/.test(name) ? name : lower(name);
  const found = readSpec(spec);
  const { item, items, dataKey, columns, required, skillName, task } = found;
  const { rules, statuses } = found;
  const code = (value) => JSON.stringify(value);
  const folder = `src/tools/${id}`;
  const missing = required[0];
  const header = columns.filter((column) => column !== missing).join(',');

  return {
    [`${folder}/logic.js`]: `// The rules from specs/${id}.md. Nothing here changes the work it is given.
// Functions that edit return a new copy.

export const TITLE_LIMIT = 80;
export const UNTITLED = ${code(`Untitled ${item}`)};

// R1. In order. The first one that fits wins.
export const STATUSES = ${code(statuses)};

// The whole tool's data: { ${dataKey}, selectedId }.
export const EMPTY = { ${dataKey}: [], selectedId: null };

export const CSV_COLUMNS = ${code(columns)}.map((key) => ({ key, label: key }));
`,
    [`${folder}/logic.test.js`]: `import { expect, test } from 'vitest';
import { CSV_COLUMNS, STATUSES } from './logic.js';

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(STATUSES).size).toBe(STATUSES.length);
  expect(STATUSES.at(-1)).toBe('Ready');
});

// Write these first, then the code. Remove the ones that are not about logic.
${rules.map((rule) => `test.todo(${code(rule)});`).join('\n')}
`,
    [`${folder}/import.js`]: `import { readTable } from '../../lib/import.js';
import { CSV_COLUMNS } from './logic.js';

// Reads ${items} from a CSV file or pasted text, for ImportPanel. Nothing is
// added here. One with any problem is left out as a whole.

export const REQUIRED = ${code(required)};

// The rows of a CSV file as { rows }, or { problem } in words.
export function readRows(text) {
  const table = readTable(text, {
    columns: CSV_COLUMNS.map(({ label }) => label),
    required: REQUIRED,
  });
  if (table.status === 'missing') {
    const names = table.missing.map((name) => \`"\${name}"\`).join(' or ');
    return { problem: \`The file has no \${names} column. Nothing was added.\` };
  }
  if (table.rows.length === 0) {
    return { problem: ${code(`There are no ${items} in the file. Nothing was added.`)} };
  }
  return { rows: table.rows };
}

// TO WRITE: turn rows and pasted text into { found }, as ImportPanel describes.
`,
    [`${folder}/import.test.js`]: `import { expect, test } from 'vitest';
import { readRows, REQUIRED } from './import.js';
import { CSV_COLUMNS } from './logic.js';

const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');

test('reads a file with the columns from "Download CSV"', () => {
  const { rows } = readRows(\`\${HEADER}\\nsome text\\n\`);
  expect(rows).toHaveLength(1);
});

test('says why a file cannot be used', () => {
  expect(REQUIRED).toContain(${code(missing)});
  expect(readRows(${code(`${header || 'other'}\nx\n`)}).problem).toContain(${code(`"${missing}"`)});
  expect(readRows(HEADER).problem).toContain('no ${items}');
});

test.todo('a CSV from this tool comes back with nothing lost');
test.todo('copied Markdown comes back');
test.todo('the example in SKILL.md is ready, with no errors');
`,
    [`${folder}/resources.js`]: `import guide from './guide.md?raw';
// TO WRITE: make template.xlsx. Nothing uses this file until it is listed in
// src/tools/resources.js.
// Inline, because Vercel gives a separate file its own name on download.
import template from './template.xlsx?url&inline';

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
TO WRITE: one complete example in the "Copy as Markdown" layout.
\`\`\`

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
// test and put what it checks after the number.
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
    const isCode = path.endsWith('.js');
    const settings = { ...(await resolveConfig(path)), filepath: path };
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, isCode ? await format(text, settings) : text);
    console.log(`Made ${path}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await run(process.argv.slice(2));
}
