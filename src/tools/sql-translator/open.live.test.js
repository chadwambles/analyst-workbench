import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  addPlanned,
  planRestore,
  readBackupFile,
} from '../../lib/back/backup.js';
import { previewWords } from '../../lib/back/words.js';
import { toCsv } from '../../lib/export.js';
import {
  closedInBackup,
  fromCsv,
  fromText,
  readBackup,
} from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, isSavedWork, newRow } from '../../lib/sheet/work.js';
import { skillProblem } from '../../lib/skill.js';
import guide from './guide.md?raw';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { needs } from '../needs.js';
import samples from './samples.previews.js';
import saved from './saved.js';
import skill from './SKILL.md?raw';
import fromPreviews from './testFromPreviews.json';
import * as view from './view.previews.jsx';

// Rule R23 in specs/sql-translator.md: the live site has SQL to words only. The text
// from previews is made by fromLive.test.js, which fails when it is out of date.
const WHY =
  'This starts from a question. Only SQL can be translated here, so it is left out.';
const TELLS =
  /question|from words|words to sql|your tables|also called|one row is\b.*\||values it can have|get (?:the |you )?sql|write sql|how i read it|prompt/i;

const itemOf = (sql, title) => ({
  ...createItem(sheet, `id-${title}`, '2027-12-27T09:00:00.000Z'),
  title,
  lines: sql.split('\n').map((line, index) =>
    newRow(sheet, 'lines', `${title}-${index}`, {
      text: line.trimStart(),
      indent: String(line.length - line.trimStart().length || ''),
    }),
  ),
});
const PAID = itemOf('SELECT id\n\n  FROM orders\n', 'Paid');
const linesOf = ({ title, database, lines }) => ({
  title,
  database,
  lines: lines.map(({ text, indent }) => [text, indent]),
});
const csvOf = (...translations) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { translations, selectedId: null }));

test('AC-76: only the statuses for SQL are there, and the samples have each of them', () => {
  expect(Object.values(STATUS)).toEqual([
    'Paste a query',
    "Find what isn't closed",
    'Check that it is SQL',
    'Stop before you run it',
    'Read one part yourself',
    'Explained',
  ]);
  expect(isSavedWork(sheet, samples)).toBe(true);
  const statuses = samples.translations.map(sheet.status);
  expect(statuses[0]).toBe('Explained');
  expect(new Set(statuses)).toEqual(new Set(Object.values(STATUS)));
});

test('AC-76: the screen has one way to start, and no other parts', () => {
  expect({ ...view }).toMatchObject({
    ABOUT:
      "Paste SQL and read in plain words what it does, step by step. A part that the tool can't read is named. It works from written rules, and it isn't AI.",
    STARTS: undefined,
    MORE_EXPORTS: [],
    MORE_LAYOUT: [],
  });
});

test('AC-76: a query is explained, with its counts and its next step', () => {
  expect(sheet.status(PAID)).toBe('Explained');
  expect(counts(PAID).map(({ count, words }) => `${count} ${words}`)).toEqual([
    '4 lines',
    '0 not explained',
  ]);
  expect(nextStep(createItem(sheet, 'a', 'now'))).toMatchObject({
    action: 'Go to "Query"',
  });
});

describe('AC-77: nothing tells of getting SQL for a question', () => {
  test('in the guide', () => {
    expect(guide).not.toMatch(/<!--|How I read it|Copy SQL|Your tables/);
    expect(guide).not.toMatch(/from a question|gives you the SQL/i);
    expect(guide).toContain('## Keeping your work');
  });
  test('in the skill, which agents accept', () => {
    expect(skillProblem(skill)).toBeNull();
    expect(skill).not.toMatch(/<!--|Starts from|SQL is ready|CREATE TABLE/);
    expect(skill).not.toMatch(/turns? a question|give you a question/i);
  });
  test('in the CSV and in Markdown', () => {
    expect(csvOf(PAID).split('\r\n').slice(0, 3)).toEqual([
      '\uFEFFtranslation,database,row,line,spaces in front,explained,missing,translation number',
      'Paid,PostgreSQL,line 1,SELECT id,,The id of orders.,,1',
      'Paid,PostgreSQL,line 2,,,The id of orders.,,1',
    ]);
    expect(toMarkdown(sheet, PAID)).toBe(
      '## Paid\n\n- **Database:** PostgreSQL\n\n```sql\nSELECT id\n\n  FROM orders\n\n```\n',
    );
  });
  test('in the samples and in the words that find the tool', () => {
    expect(JSON.stringify(samples)).not.toMatch(TELLS);
    expect(needs['sql-translator']).not.toMatch(
      /question|write|generate|make|build|without knowing/,
    );
  });
});

test('AC-39: the example in the skill has nothing missing', () => {
  const [, , example] = skill.match(/(`{3,})\n(## [\s\S]*?)\1/);
  const { found } = fromText(sheet, example);
  expect(found.map(({ status }) => status)).toEqual(['Explained']);
});

test('AC-80: what goes out comes back', () => {
  for (const { found } of [
    fromCsv(sheet, csvOf(PAID)),
    fromText(sheet, toMarkdown(sheet, PAID)),
  ]) {
    expect(found.map(({ value }) => linesOf(value))).toEqual([linesOf(PAID)]);
  }
});

describe('a file from a preview', () => {
  test.each([
    ['CSV', (text) => fromCsv(sheet, text), fromPreviews.csv],
    ['Markdown', (text) => fromText(sheet, text), fromPreviews.markdown],
  ])('AC-78: %s names the question, and has the query', (_, read, text) => {
    const { found, unused = [], leftOut = false } = read(text);
    expect(found).toHaveLength(2);
    const [query, question] = found;
    expect(question).toEqual({ title: 'Sales by region', problem: WHY });
    expect(linesOf(query.value)).toEqual(linesOf(PAID));
    expect([unused, leftOut]).toEqual([[], false]);
  });

  test('AC-78: another word under "starts from" is still a problem', () => {
    expect(
      fromCsv(sheet, 'translation,starts from,line\nA,JSON,SELECT 1\n').found,
    ).toEqual([
      {
        title: 'A',
        problem: '"JSON" is not known for "Starts from". It can be "SQL".',
      },
    ]);
  });

  test('a file with a column that nobody knows still says so', () => {
    expect(
      fromCsv(sheet, 'translation,question,line,extra\nA,,SELECT 1,x\n').unused,
    ).toEqual(['extra']);
  });

  test('AC-79: a backup with a question is refused with the reason', () => {
    const text = JSON.stringify(fromPreviews.backup);
    expect(readBackup(sheet, text)).toBeNull();
    expect(closedInBackup(sheet, text)).toBe(
      'This backup has 1 translation that starts from a question. Only SQL can be translated here. Nothing has changed.',
    );
    const [query, question] = fromPreviews.backup.translations;
    expect(
      closedInBackup(
        sheet,
        JSON.stringify({
          translations: [question, { ...question, id: 'other' }, query],
          selectedId: null,
        }),
      ),
    ).toMatch(/^This backup has 2 translations that start from a question\./);
    expect(closedInBackup(sheet, '{')).toBeNull();
    expect(closedInBackup(sheet, 'null')).toBeNull();
    expect(
      closedInBackup(sheet, JSON.stringify({ translations: [query] })),
    ).toBeNull();
  });

  test.each([[undefined], [null], ['Words'], ['']])(
    'AC-79: a question that says %j for what it is, is still a question',
    (direction) => {
      const [query, question] = fromPreviews.backup.translations;
      const refused = (item) =>
        closedInBackup(
          sheet,
          JSON.stringify({ translations: [query, item], selectedId: null }),
        );
      expect(refused({ ...question, direction })).toMatch(/^This backup has 1/);
      const only = { ...query, direction };
      expect(refused({ ...only, tables: question.tables })).not.toBeNull();
      expect(refused(only)).toBeNull();
    },
  );

  test('AC-80: a backup with only queries is read, and holds nothing else', () => {
    const [query] = fromPreviews.backup.translations;
    const data = readBackup(
      sheet,
      JSON.stringify({ translations: [query], selectedId: query.id }),
    );
    expect(linesOf(data.translations[0])).toEqual(linesOf(PAID));
    expect(Object.keys(data.translations[0]).sort()).toEqual([
      'database',
      'id',
      'lines',
      'title',
      'updatedAt',
    ]);
  });

  test('AC-79: a backup of everything adds the query and names the question', () => {
    const file = readBackupFile(
      JSON.stringify({
        analystWorkbench: 'backup',
        version: 1,
        pins: [],
        tools: { 'sql-translator': fromPreviews.backup },
      }),
    );
    const plan = planRestore(
      file.backup,
      [
        {
          id: 'sql-translator',
          name: 'SQL translator',
          saved,
          stored: { status: 'empty' },
        },
      ],
      [],
    );
    const words = previewWords(plan, { 'sql-translator': 'SQL translator' });
    expect(words.button).toBe('Add 1 thing');
    expect(words.cannot).toEqual([
      { title: 'SQL translator: Sales by region', detail: WHY },
    ]);
    let id = 0;
    const work = addPlanned(
      saved,
      plan.plans[0],
      () => `new-${(id += 1)}`,
      'now',
    );
    expect(work.translations.map(linesOf)).toEqual([linesOf(PAID)]);
    expect(saved.isSaved(work)).toBe(true);
  });

  test('a query keeps what it has in a part of a question', () => {
    const [query] = fromPreviews.backup.translations;
    const tables = [{ id: 'a', name: 'orders', row: '', also: '' }];
    const data = {
      translations: [{ ...query, question: 'sql', tables }],
      selectedId: null,
    };
    const [kept] = saved.complete(data).translations;
    expect(kept).toMatchObject({ question: 'sql', tables });
    expect(kept).toHaveProperty('direction', 'sql');
    // And it still opens after a second visit.
    expect(saved.isSaved(saved.complete(saved.complete(data)))).toBe(true);
  });

  test('saved work with a question in it is never opened as an empty query', () => {
    expect(saved.isSaved(saved.complete(fromPreviews.backup))).toBe(false);
  });
});

test('the texts have both halves in one file', () => {
  const raw = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
  for (const name of ['guide.md', 'SKILL.md']) {
    expect(raw(name)).toContain('<!-- previews -->');
  }
});
