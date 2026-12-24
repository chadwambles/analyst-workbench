import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { storiesFromCsv, storiesFromText } from './import.js';
import { CSV_COLUMNS, csvRows, toMarkdown } from './logic.js';
import sample from './sample.json';
import skill from './SKILL.md?raw';

// Everything the visitor wrote, without ids and dates.
const words = ({ title, who, what, why, checks }) => ({
  title,
  who,
  what,
  why,
  checks: checks.map(({ kind, given, when, then }) => ({
    kind,
    given,
    when,
    then,
  })),
});
const values = ({ found }) => found.map(({ value }) => words(value));

const HEADER = 'story,who,what,why,kind,given,when,then,story number';
const csv = (...rows) => storiesFromCsv([HEADER, ...rows].join('\n'));

test('reads the blank template, filled in and saved as CSV by Excel', () => {
  const { found } = storiesFromCsv(
    [
      '\uFEFFstory,who,what,why,kind,given,when,then',
      'Set a price,shop owner,"to change a price, even ""free""",it stays right,It allows,+3,1/2,=5',
      'Set a price,shop owner,"to change a price, even ""free""",it stays right,It refuses,007,I save,-1 is refused',
      'Only an idea,,,,,,,',
      '',
    ].join('\r\n'),
  );
  expect(
    found.map(({ title, detail, status }) => [title, detail, status]),
  ).toEqual([
    ['Set a price', '2 checks.', 'Needs an edge case'],
    ['Only an idea', '0 checks.', 'Finish the sentence'],
  ]);
  expect(found[0].value.checks).toEqual([
    { kind: 'allow', given: '+3', when: '1/2', then: '=5' },
    { kind: 'refuse', given: '007', when: 'I save', then: '-1 is refused' },
  ]);
});

describe('stories from CSV', () => {
  test('AC-24: every sample story comes back as it was, even twice', () => {
    const stories = [...sample.stories, ...sample.stories];
    const result = storiesFromCsv(toCsv(CSV_COLUMNS, csvRows({ stories })));
    expect(values(result)).toEqual(stories.map(words));
  });

  test('AC-42: text after the last column leaves out that story only', () => {
    const { found } = storiesFromCsv(
      `story,kind,then\nOne,allow,a\nOne,refuse,it is refused, and says why\nTwo,allow,"a, b",,\n,,,lost\n`,
    );
    expect(found.map(({ title, problem }) => [title, problem])).toEqual([
      [
        'One',
        'Row 3 has text after its last column. Put quotes around a text with a comma in it.',
      ],
      ['Two', undefined],
      [
        'Untitled story',
        'Row 5 has text after its last column. Put quotes around a text with a comma in it.',
      ],
    ]);
    expect(found[1].value.checks[0].then).toBe('a, b');
  });

  test('without story numbers, matching neighbors are one story', () => {
    const { found } = storiesFromCsv(
      'story,kind,given\nA,allow,x\nA,EDGE,y\nB,It refuses,z\n',
    );
    expect(
      found.map(({ value }) => value.checks.map(({ kind }) => kind)),
    ).toEqual([['allow', 'edge'], ['refuse']]);
  });

  test('a row with empty check columns is a story with no checks', () => {
    const [{ value, detail, status }] = csv('A,who,what,why,,,,,1').found;
    expect(value.checks).toEqual([]);
    expect([detail, status]).toEqual(['0 checks.', 'No checks yet']);
  });

  test('the preview counts checks that are not finished', () => {
    expect(csv('A,a,b,c,allow,x,,,1').found[0].detail).toBe(
      '1 check, 1 not finished.',
    );
  });

  test('AC-28: names the missing columns', () => {
    expect(storiesFromCsv('story,who\nA,b').problem).toContain('no "kind"');
    expect(storiesFromCsv(`${HEADER}\n`).problem).toContain('no stories');
  });

  test.each([
    ['AC-29: a long title', `${'x'.repeat(81)},,,,,,,,1`, 'The title is 81'],
    ['a long who', `A,${'x'.repeat(121)},,,,,,,1`, '"Who" is 121'],
    ['a long cell', `A,,,,edge,,,${'x'.repeat(241)},1`, '"Then" in check 1'],
    ['an unknown kind', 'A,,,,maybe,x,,,1', 'Row 2 has the kind "maybe"'],
    ['no kind', 'A,,,,,x,,,1', 'Row 2 has no kind'],
  ])('%s leaves out that story only', (_, row, reason) => {
    const { found } = csv(row, 'Good,,,,allow,x,,,2');
    expect(found[0].problem).toContain(reason);
    expect(found[0].value).toBeUndefined();
    expect(found[1].value.title).toBe('Good');
  });

  test('two stories with one number are refused, not mixed', () => {
    const { found } = csv('A,,,,allow,x,,,1', 'B,,,,allow,x,,,1');
    expect(found).toHaveLength(1);
    expect(found[0].problem).toContain('Rows 2 and 3');
  });

  test('an imported title counts as renamed, except the default', () => {
    const renamed = csv('Mine,,w,,,,,,1', 'Untitled story,,w,,,,,,2').found.map(
      ({ value }) => value.renamed,
    );
    expect(renamed).toEqual([true, false]);
  });
});

describe('stories from text', () => {
  test('AC-25: a copied story comes back, without unfinished checks', () => {
    const done = sample.stories.filter(
      ({ who, what, why }) => who.trim() && what.trim() && why.trim(),
    );
    expect(done.length).toBeGreaterThan(5);
    const wanted = done.map(words).map((story) => ({
      ...story,
      checks: story.checks.filter((c) => c.given && c.when && c.then),
    }));
    expect(values(storiesFromText(done.map(toMarkdown).join('\n')))).toEqual(
      wanted,
    );
  });

  test('words like ", then" inside a part stay in that part', () => {
    const story = {
      title: 'Save',
      who: 'clerk, I want it all',
      what: 'to save, so that it stays\\',
      why: '1.',
      checks: [
        {
          kind: 'allow',
          given: 'a form, When open',
          when: 'I save, then close',
          then: 'it is kept, then shown',
        },
      ],
    };
    expect(values(storiesFromText(toMarkdown(story)))).toEqual([
      { ...story, why: '1' },
    ]);
  });

  test('a backslash before a comma, as in a path, is only text', () => {
    const { found } = storiesFromText(
      '## T\nAs a clerk, I want C:\\in\\, so that x.\n- **It allows.** Given a file in C:\\temp\\, when I open it, then it opens.',
    );
    expect(found[0].problem).toBeUndefined();
    expect(found[0].value.what).toBe('C:\\in\\');
    expect(found[0].value.checks[0]).toMatchObject({
      given: 'a file in C:\\temp\\',
      when: 'I open it',
      then: 'it opens',
    });
  });

  test('prompts in brackets are gaps, and "As an" is accepted', () => {
    const { found } = storiesFromText(
      '# T\nAs an owner, I want (what do they want?), so that \\*it\\* works.',
    );
    expect(found[0].value).toMatchObject({
      who: 'owner',
      what: '',
      why: '*it* works',
    });
  });

  test('a code block with other text around it', () => {
    const result = storiesFromText(
      'Sure:\n```\n## T\nAs a a, I want b, so that c.\n```\nReady',
    );
    expect(result.found).toHaveLength(1);
    expect(result.leftOut).toBe(true);
  });

  test('AC-34: the example in SKILL.md is one ready story', () => {
    expect(storiesFromText(skill).found).toEqual([
      expect.objectContaining({ detail: '3 checks.', status: 'Ready' }),
    ]);
  });

  test('says what it could not read', () => {
    const { found } = storiesFromText(
      [
        '## No sentence',
        '## Bad check',
        'As a a, I want b, so that c.',
        '- It works',
        '## Extra',
        'As a a, I want b, so that c.',
        '',
        'More words',
      ].join('\n'),
    );
    expect(found.map(({ problem }) => problem)).toEqual([
      expect.stringContaining('It needs a sentence'),
      expect.stringContaining('"It works"'),
      expect.stringContaining('"More words"'),
    ]);
    expect(storiesFromText('hello').problem).toContain('No stories');
  });
});

describe('what the preview says, exactly', () => {
  test('a story is ready only when nothing is missing', () => {
    const rows = ['allow', 'refuse', 'edge'].map(
      (kind) => `A,a,b,c,${kind},x,y,z,1`,
    );
    const { found } = csv(...rows, 'B,a,b,c,allow,x,y,z,2');
    expect(found.map(({ status, ready }) => [status, ready])).toEqual([
      ['Ready', true],
      ['Nothing refused yet', false],
    ]);
  });

  test('both missing columns are named', () => {
    expect(storiesFromCsv('who,what\na,b').problem).toBe(
      'The file has no "story" or "kind" column. Nothing was added.',
    );
  });

  test.each([
    ['maybe', '"maybe"'],
    ['  maybe  ', '"maybe"'],
    ['.allow', '".allow"'],
    ['x'.repeat(60), `"${'x'.repeat(60)}"`],
    ['x'.repeat(61), `"${'x'.repeat(60)}..."`],
  ])('the kind %j is not known', (kind, quoted) => {
    expect(csv(`A,,,,${kind},x,,,1`).found[0].problem).toBe(
      `Row 2 has the kind ${quoted}. It can be "allow", "refuse" or "edge".`,
    );
  });

  test('a kind of only spaces is no kind', () => {
    expect(csv('A,,,,  ,x,,,1').found[0].problem).toBe('Row 2 has no kind.');
  });
});

test('spaces around a title or a kind, and a mark after a kind, do not matter', () => {
  const { found } = csv('  A  ,,,, It allows. ,x,,,1', 'B,,,,edge:,x,,,2');
  expect(found.map(({ title }) => title)).toEqual(['A', 'B']);
  expect(found.map(({ value }) => value.checks[0].kind)).toEqual([
    'allow',
    'edge',
  ]);
});

test('a row with only spaces under the checks is a story with no checks', () => {
  expect(csv('A,a,b,c, , , , ,1').found[0].value.checks).toEqual([]);
});

test.each([
  ['Mr. Smith', 'Mr. Smith', 'it works', 'it works'],
  ['1\\. clerk', '1. clerk', 'it works', 'it works'],
  ['clerk', 'clerk', 'it is in C:\\\\\\', 'it is in C:\\'],
])(
  'only the last period of a sentence is taken off: %j',
  (who, readWho, why, readWhy) => {
    const { found } = storiesFromText(
      `## T\nAs a ${who}, I want x, so that ${why}.`,
    );
    expect(found[0].value).toMatchObject({ who: readWho, why: readWhy });
  },
);

test('a heading with no title and no sentence is an untitled story', () => {
  expect(storiesFromText('## \nhello').found).toEqual([
    {
      title: 'Untitled story',
      problem: 'It needs a sentence like "As a ..., I want ..., so that ..."',
    },
  ]);
});

test('rows with a space after the title are one item', () => {
  const { found } = storiesFromCsv(
    'story,who,what,why,kind,given,when,then\nA,b,c,d,Allow,e,f,g\nA ,b , c,d,Refuse,e,f,g',
  );
  expect(found).toHaveLength(1);
  expect(found[0].problem).toBeUndefined();
});
