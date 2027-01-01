// A sheet that needs a field, with that field as a code block and steps in Markdown.
import { describe, expect, test } from 'vitest';
import { fromCsv, fromText } from './in.js';
import { csvColumns, csvRows, toMarkdown } from './out.js';
import { sums } from './testSheet.js';

const sum = (work, more) => ({
  ...{ id: 'a', title: 'Total', by: '', work, fine: [], updatedAt: '' },
  ...more,
});
const fine = (why, where = '') => ({ id: why, why, where });
const inCsv = (text) => fromCsv(sums, text).found.map(short);
const inText = (text) => {
  const { found = [], problem, leftOut } = fromText(sums, text);
  return { problem, leftOut: Boolean(leftOut), found: found.map(short) };
};
const short = ({ title, value, problem }) =>
  problem
    ? { title, problem }
    : {
        title,
        by: value.by,
        work: value.work,
        fine: value.fine.map(({ why, where }) => [why, where]),
      };
const good = (work, more) => ({
  title: 'Total',
  by: '',
  work,
  fine: [],
  ...more,
});

describe('a CSV', () => {
  test('has no column that says the row', () => {
    expect(csvColumns(sums).map(({ label }) => label)).toEqual([
      'name',
      'by',
      'sum',
      'why',
      'where',
      'long',
      'missing',
      'sum number',
    ]);
    expect(
      csvRows(sums, { sums: [sum('1+1', { fine: [fine('Yes', 'here')] })] }),
    ).toHaveLength(1);
  });

  test('an empty cell means the same as the row above, for the same title and number', () => {
    const rows = [
      'name,sum,why,sum number',
      'Total,1+1,One,1',
      'Total,,Two,1',
      'Total,  ,Three,1',
    ].join('\n');
    expect(inCsv(rows)).toEqual([
      good('1+1', {
        fine: [
          ['One', ''],
          ['Two', ''],
          ['Three', ''],
        ],
      }),
    ]);
  });

  test('and not for another title, or another number', () => {
    expect(inCsv('name,sum,why\nTotal,1+1,One\nOther,,Two\n')).toEqual([
      good('1+1', { fine: [['One', '']] }),
      good('', { title: 'Other', fine: [['Two', '']] }),
    ]);
    expect(
      inCsv('name,sum,why,sum number\nTotal,1+1,One,1\nTotal,,Two,2\n'),
    ).toEqual([
      good('1+1', { fine: [['One', '']] }),
      good('', { fine: [['Two', '']] }),
    ]);
  });

  test('the first row has none above it, and another text is another one', () => {
    expect(
      inCsv('name,sum,why\nTotal,,One\nTotal,2+2,Two\nTotal,3+3,\n'),
    ).toEqual([
      good('', { fine: [['One', '']] }),
      good('2+2', { fine: [['Two', '']] }),
      good('3+3'),
    ]);
  });

  test('a part that is needed has to be there', () => {
    expect(inCsv('name,sum,why,where\nTotal,1+1,,here\n')).toEqual([
      { title: 'Total', problem: 'Row 2: "Why" is empty.' },
    ]);
  });

  test('code keeps its lines and its spaces, and other text is one line', () => {
    expect(
      inCsv(
        'name,by,sum\r\n"To  \r\n\r\n  tal","  Kim \n\n Lee ","1 +\r\n  1\r2"\r\n',
      ),
    ).toEqual([good('1 +\n  1\n2', { title: 'To tal', by: 'Kim Lee' })]);
  });

  test('says which column is not there', () => {
    expect(fromCsv(sums, 'name,why\nTotal,Yes\n').problem).toBe(
      'The file has no "sum" column. Nothing was added.',
    );
  });
});

describe('Markdown', () => {
  test('has the field as code, the steps as a list, and then the rows', () => {
    expect(
      toMarkdown(sums, sum('1+1', { by: 'Kim', fine: [fine('Yes', 'here')] })),
    ).toBe(
      '## Total\n\n- **By:** Kim\n\n```\n1+1\n```\n\n1. Read it: 3\n2. Done: yes\n\n| Why | Where |\n| --- | --- |\n| Yes | here |\n',
    );
    expect(toMarkdown(sums, sum('', { by: 'Kim' }))).toBe(
      '## Total\n\n- **By:** Kim\n',
    );
  });

  test.each([
    ['# one', 'sum'],
    ['1\n  ## two', 'sum'],
    ['1\n### three', ''],
    ['1\n#four', ''],
    ['x # five', ''],
  ])('a line like a heading gets the block a name: %j', (work, language) => {
    const text = toMarkdown(sums, sum(work));
    expect(text).toContain(`\n\n\`\`\`${language}\n${work}\n\`\`\`\n`);
    expect(inText(text)).toEqual({
      problem: undefined,
      leftOut: false,
      found: [good(work)],
    });
  });

  test('comes back whole, without the steps', () => {
    const own = sum('1+1', { by: 'Kim', fine: [fine('Yes', 'here')] });
    expect(inText(toMarkdown(sums, own)).found).toEqual([
      good('1+1', { by: 'Kim', fine: [['Yes', 'here']] }),
    ]);
  });

  test.each([
    ['=A1<2', '`=A1<2`'],
    ['="`"', '``="`"``'],
    ['`=1``', '``` `=1`` ```'],
  ])('a step with code keeps every sign: %j', (code, own) => {
    const more = { ...sums, worked: { steps: () => [{ words: 'A_b', code }] } };
    const text = toMarkdown(more, sum('1+1'));
    expect(text).toContain(`\n1. A\\_b: ${own}\n`);
    expect(fromText(more, text).found.map(short)).toEqual([good('1+1')]);
  });

  const STEPS = '## Total\n\n```\n1+1\n```\n\n';
  test.each(['1. Read it: 3', '  12) Read: 3', '3.  Read, and more: 3'])(
    'a step is left out: %j',
    (line) => {
      expect(inText(`${STEPS}${line}\n`).found).toEqual([good('1+1')]);
    },
  );
  test.each([
    'Read it: 3',
    'x 1. Read: 3',
    '1.Read: 3',
    '1. Read:3',
    '1. Read',
  ])('and this is no step: %j', (line) => {
    expect(inText(`${STEPS}${line}\n`).found).toEqual([
      {
        title: 'Total',
        problem: `This is not part of a sum: "${line}"`,
      },
    ]);
  });
  test('a step under the rows is a note', () => {
    const text = `${STEPS}| Why |\n| --- |\n| Yes |\n\n1. Read it: 3\n`;
    expect(inText(text).found).toEqual([
      {
        title: 'Total',
        problem: 'This is not part of a sum: "1. Read it: 3"',
      },
    ]);
  });

  test('two blocks are one too many', () => {
    expect(inText(`${STEPS}\`\`\`sum\n2+2\n\`\`\`\n`).found).toEqual([
      { title: 'Total', problem: 'There is more than one code block.' },
    ]);
  });
});
