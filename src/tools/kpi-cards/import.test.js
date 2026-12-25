import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { csvRows, toMarkdown } from './exports.js';
import { cardsFromCsv, cardsFromText, readRows, REQUIRED } from './import.js';
import {
  createCard,
  CSV_COLUMNS,
  LIMITS,
  STATUS,
  TITLE_LIMIT,
} from './logic.js';
import { orders, readyCard } from './testCards.js';
import { CHOICES, readNumber } from './values.js';

const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');
const plain = (card) => ({ ...card, id: '', updatedAt: '' });
const values = ({ found }) => found.map(({ value }) => value);

const AWKWARD = [
  readyCard(),
  orders({ baseline: '-250.5', target: '-0.25', better: 'higher' }),
  readyCard({ kind: 'average', unit: 'minutes per call' }),
  readyCard({ kind: 'other', unit: 'x', outOf: '' }),
  createCard('', ''),
  // The same words twice.
  createCard('', ''),
  orders({
    title: '=1+1',
    what: '+1, "quoted" and\ttabs',
    leftOut: "'=typed",
    source: '1.10',
    baselineFrom: 'Mar 2027',
    owner: 'Owner: **the** shop.',
    watch: '- #1  two spaces \\ back|slash <b>',
    baseline: 'lots',
    target: '1,000',
  }),
  readyCard({ owner: 'true', baselineFrom: "'March 2027", target: '101' }),
  orders({ baseline: '007', target: '1.50', unit: '%' }),
  orders({ baseline: '9%', target: '1/2' }),
  orders({ baseline: '123456789.25', target: "'5" }),
];

test('a CSV from this tool comes back with nothing lost', () => {
  const text = toCsv(CSV_COLUMNS, csvRows({ cards: AWKWARD }));
  const read = cardsFromCsv(text);
  expect(read.unused).toEqual([]);
  expect(values(read)).toEqual(AWKWARD.map(plain));
});

test('copied Markdown comes back, apart from hidden parts', () => {
  const shown = AWKWARD.map((card) => ({
    ...card,
    outOf: card.kind === 'share' || card.kind === 'average' ? card.outOf : '',
  }));
  const read = cardsFromText(shown.map(toMarkdown).join('\n'));
  // A tab is a space in Markdown.
  expect(values(read)).toEqual(
    shown.map(plain).map((card) => ({
      ...card,
      what: card.what.replace('\t', ' '),
    })),
  );
});

test('labels in other forms are read too', () => {
  const read = cardsFromText(
    '## A\n* Owner: Baker\nSOURCE: Till\n- **Kind**: Share\n- **Unit:**\n- Change: Up 5',
  );
  expect(values(read)[0]).toMatchObject({
    title: 'A',
    owner: 'Baker',
    source: 'Till',
    kind: 'share',
    unit: '',
  });
});

test('what cannot be read is said, and never put in a field', () => {
  const problems = (text) => cardsFromText(text).found.map((f) => f.problem);
  expect(
    problems('## A\n- Owner: Baker\nand the shop\n## B\n- Colour: red'),
  ).toEqual([
    'This is not part of a card: "and the shop"',
    'This is not part of a card: "Colour: red"',
  ]);
  expect(problems('## A\n- Better: more')).toEqual([
    '"more" is not a way to be better. It can be "Higher" or "Lower".',
  ]);
  expect(problems('## A\n- Change: Up 5\n- Change: Up 6')).toEqual([
    '"Change" appears more than once.',
  ]);
  expect(problems(`## A\n- Owner: ${'x'.repeat(61)}`)).toEqual([
    '"Owner" is 61 characters. The limit is 60.',
  ]);
});

test('says why a file cannot be used', () => {
  expect(REQUIRED).toContain('measure');
  expect(readRows(HEADER.replace('measure,', '')).problem).toContain(
    '"measure"',
  );
  expect(readRows(HEADER).problem).toContain('no cards');
  expect(cardsFromText('hello').problem).toContain('No cards were found');
});

test('says which row and which words, for a choice that is not one', () => {
  const problems = (text) => cardsFromCsv(text).found.map((f) => f.problem);
  expect(problems('measure,kind\nA,Share\nB,ratio\n')).toEqual([
    undefined,
    'Row 3: "ratio" is not a kind of measure. It can be "A number", "A share, in %", "An average" or "Another way".',
  ]);
  expect(problems(`measure,better\nA,${'x'.repeat(60)}\n`)[0]).toContain(
    `Row 2: "${'x'.repeat(60)}" is not`,
  );
  expect(problems(`measure,better\nA,${'x'.repeat(61)}\n`)[0]).toContain(
    `Row 2: "${'x'.repeat(60)}..." is not`,
  );
  expect(problems(`measure\n${'x'.repeat(81)}\n`)).toEqual([
    'The title is 81 characters. The limit is 80.',
  ]);
});

test('a file without a name for each measure is refused', () => {
  expect(cardsFromCsv('kind,owner\nShare,Baker\n')).toEqual({
    problem: 'The file has no "measure" column. Nothing was added.',
  });
});

test('"Out of" and "Divided by" are the same part', () => {
  const read = cardsFromText('## A\n- Out of: calls\n- Divided by: days');
  expect(read.found[0].problem).toBe(
    '"Out of" and "Divided by" are the same part, and it appears more than once.',
  );
});

test('a line break in a cell becomes a space', () => {
  const { found } = cardsFromCsv(
    'measure,owner,source\n"  Late  \n\n orders ","Shop\nmanager","  Till "\n',
  );
  expect(found[0].value).toMatchObject({
    title: 'Late orders',
    owner: 'Shop manager',
    source: 'Till',
  });
});

test('says the kind, and whether a card is ready', () => {
  const cards = [readyCard(), orders({ owner: '' }), createCard('', '')];
  const { found } = cardsFromCsv(toCsv(CSV_COLUMNS, csvRows({ cards })));
  expect(found).toMatchObject([
    { detail: 'A share, in %.', status: 'Ready', ready: true },
    { detail: 'A number.', status: 'Say who owns it', ready: false },
    { detail: 'No kind yet.', ready: false },
  ]);
});

test('a row without a name is a card without a name', () => {
  const read = cardsFromCsv('measure,owner\n,Baker\n,\n');
  expect(read.found).toHaveLength(1);
  expect(read.found[0]).toMatchObject({
    title: 'Untitled measure',
    status: 'Name the measure',
    ready: false,
  });
});

const skill = readFileSync(
  new URL('./SKILL.md', import.meta.url),
  'utf8',
).replaceAll('\r\n', '\n');

test('AC-81: the example in SKILL.md is ready, with no errors', () => {
  const { found } = cardsFromText(skill);
  expect(found).toMatchObject([
    { title: 'Wait time on the library phone', status: 'Ready' },
  ]);
  // It is written the way "Copy as Markdown" writes it.
  expect(skill).toContain(toMarkdown(found[0].value));
});

test('what SKILL.md says about words, limits and the change is what the tool does', () => {
  for (const choices of Object.values(CHOICES)) {
    for (const { words } of Object.values(choices)) {
      expect(skill).toContain(`"${words}"`);
    }
  }
  for (const status of Object.values(STATUS)) {
    expect(skill).toMatch(new RegExp(`^   - ${status}( \\(|$)`, 'm'));
  }
  const last = (card) => toMarkdown(card).trim().split('\n').at(-1);
  expect(skill).toContain(`\`${last(readyCard())}\``);
  const same = { unit: 'days', baseline: '4', target: '4' };
  expect(skill).toContain(`\`${last(orders(same))}\``);
  const { what, source, owner, unit } = LIMITS;
  expect(LIMITS).toMatchObject({ outOf: what, leftOut: what, watch: what });
  expect(LIMITS).toMatchObject({ baselineFrom: owner, targetBy: owner });
  expect(skill).toContain(
    `Keep the title to ${TITLE_LIMIT} characters. Keep "What is measured", "Out of", "Divided by", "Left out" and "What could get worse" to ${what}, "Source" to ${source}, "Baseline from", "Reach it by" and "Owner" to ${owner}, and "Unit" to ${unit}.`,
  );
  const [, least, most] = skill.match(/is between (-\d+) and (\d+)\./);
  const problem = (number) => readNumber('number', number).problem;
  for (const number of [least, most, '1.25']) {
    expect(problem(number)).toBeUndefined();
  }
  for (const number of [`${least}.01`, `${most}.01`, '1.255']) {
    expect(problem(number)).toBeTruthy();
  }
});
