import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { csvRows, toMarkdown } from './exports.js';
import {
  readoutsFromCsv,
  readoutsFromText,
  readRows,
  REQUIRED,
} from './import.js';
import {
  createReadout,
  CSV_COLUMNS,
  FACT_LIMIT,
  FACT_LIMITS,
  LIMITS,
  STATUS,
  TITLE_LIMIT,
} from './logic.js';
import { factsOf, readoutOf } from './testReadouts.js';
import { versionText } from './versions.js';

const skill = readFileSync(
  new URL('./SKILL.md', import.meta.url),
  'utf8',
).replaceAll('\r\n', '\n');
const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');

// Without what an import makes new.
const plain = (readout) => ({
  ...readout,
  id: 0,
  updatedAt: 0,
  facts: readout.facts.map((fact) => ({ ...fact, id: 0 })),
});
const values = ({ found }) => found.map(({ value }) => plain(value));
const problems = ({ found }) => found.map(({ problem }) => problem);

const AWKWARD = [
  readoutOf({
    title: '=1+1, "quoted"',
    asOf: '14 May',
    needBy: '5/20',
    bottomLine: 'true',
    need: 'nothing',
    noProblemReason: 'By when: never. - **As of:** x',
    oneVersionReason: "'tis so",
    facts: factsOf(
      '007 | problem | team | hidden | =A1',
      '007 | problem | team | hidden | =A1',
      ' | good',
      'It said Kind: this. | know | sponsor | For the team: no. | ',
      '(no words yet)x',
      '# 1. **bold** _a_ `b` <c> \\ | good | both | a.. | b\\.',
      'Two  spaces? | good | both | Really! | …',
      'Costs 5\u00a0000 | know | both | A\u3000B | C\u202f\u00a0D',
    ),
  }),
  { ...createReadout('a', 'now'), title: 'No facts here' },
  createReadout('b', 'now'),
  readoutOf(),
  readoutOf(),
];

describe('round trips', () => {
  test('a CSV from this tool comes back with nothing lost', () => {
    const csv = toCsv(CSV_COLUMNS, csvRows({ readouts: AWKWARD }));
    expect(values(readoutsFromCsv(csv))).toEqual(AWKWARD.map(plain));
  });

  test('copied Markdown comes back', () => {
    const text = AWKWARD.map(toMarkdown).join('\n');
    const result = readoutsFromText(text);
    expect(problems(result)).toEqual(AWKWARD.map(() => undefined));
    expect(values(result)).toEqual(AWKWARD.map(plain));
    expect(values(readoutsFromText(`Here:\n\`\`\`\n${text}\n\`\`\``))).toEqual(
      AWKWARD.map(plain),
    );
  });

  test('words for nothing that a visitor typed stay words', () => {
    const typed = readoutOf({ facts: factsOf('(no words yet)') });
    expect(values(readoutsFromText(toMarkdown(typed)))).toEqual([plain(typed)]);
  });
});

describe('a CSV', () => {
  test('says why a file cannot be used', () => {
    for (const name of REQUIRED) {
      const others = HEADER.split(',').filter((column) => column !== name);
      expect(readRows(`${others.join(',')}\nx\n`).problem).toBe(
        `The file has no "${name}" column. Nothing was added.`,
      );
    }
    expect(readRows(HEADER).problem).toContain('no readouts');
  });

  test('two columns are enough', () => {
    const [first, second] = values(
      readoutsFromCsv('Fact,READOUT\nA,One\nB,One \nC,Two\n'),
    );
    expect(first).toEqual(
      plain({
        ...createReadout('', ''),
        title: 'One',
        facts: factsOf('A', 'B'),
      }),
    );
    expect(second.title).toBe('Two');
  });

  test('what belongs to the whole readout can be on one row', () => {
    const [readout] = values(
      readoutsFromCsv(
        'readout,fact,bottom line,as of\nOne,A,,\nOne,B,It works,today\nOne,C,,\n',
      ),
    );
    expect(readout.facts).toHaveLength(3);
    expect(readout).toMatchObject({ bottomLine: 'It works', asOf: 'today' });
  });

  test('a line break in a cell is a space', () => {
    const [readout] = values(
      readoutsFromCsv('readout,fact,bottom line\n"a\nb","c\r\nd","e\n\nf"\n'),
    );
    expect(readout.title).toBe('a b');
    expect(readout.facts[0].text).toBe('c d');
    expect(readout.bottomLine).toBe('e f');
  });

  test('a problem names the row and the reason', () => {
    const long = 'x'.repeat(241);
    const file = [
      'readout,fact,kind,who gets it,needed from the sponsor,bottom line,readout number',
      'Kind,a,Risk,,,,1',
      'Who,a,,Everyone,,,2',
      'Need,a,,,Money,,3',
      'Title,a,,,,,4',
      'Other,b,,,,,4',
      'Line,a,,,,one,5',
      'Line,b,,,,two,5',
      `Long,${long},,,,,6`,
      ...Array(31).fill('Many,a,,,,,7'),
      'Comma,a,,,,,8,more',
      'NoNumber,a,,,,one,',
      'NoNumber,b,,,,two,',
    ].join('\n');
    expect(problems(readoutsFromCsv(file))).toEqual([
      'Row 2: "Risk" is not a kind. It can be "Problem", "Going well" or "Worth knowing".',
      'Row 3: "Everyone" is not who gets it. It can be "Both", "Sponsor only" or "Team only".',
      '"Needed from the sponsor": "Money" is not what you need. It can be "A decision", "Help with something" or "Nothing right now".',
      'Rows 5 and 6 have the same readout number, but "readout" is different.',
      'Rows 7 and 8 have the same readout number, but "bottom line" is different.',
      'Row 9: The fact is 241 characters. The limit is 240.',
      'It has 31 facts. The limit is 30.',
      'Row 41 has text after its last column. Put quotes around a text with a comma in it.',
      'Rows 42 and 43 have the same title, but "bottom line" is different.',
    ]);
  });
});

describe('pasted text', () => {
  test('labels without marks, and numbers that are off', () => {
    const result = readoutsFromText(`# One
1. **A.** kind: problem, Who gets it: team. For the team: Fix it

BY WHEN: Friday
* **Needed from the sponsor**: Help with something.
9) **B**
`);
    expect(problems(result)).toEqual([undefined]);
    const [readout] = values(result);
    expect(readout).toMatchObject({ need: 'help', needBy: 'Friday' });
    expect(readout.facts).toEqual(
      factsOf('A | problem | team | | Fix it', 'B').map((fact) => ({
        ...fact,
        id: 0,
      })),
    );
  });

  test.each([
    [
      '## A\n1. **B.**\n\nJust guesses.',
      /not part of a readout: "Just guesses/,
    ],
    ['## A\n- a bullet', /not part of a readout: "- a bullet"/],
    ['## A\n- **As of:** x\n- As of: y\n1. **B.**', /^"As of:" appears more/],
    ['## A\n1. B', /^This is not a fact in the right form: "1\. B"/],
    ['## A\n1. **B.** note Kind: Problem.', /^Fact 1 has text before "Kind:"/],
    [
      '## A\n1. **B.** Kind: Problem. Kind: Problem.',
      /^Fact 1: "Kind:" appears/,
    ],
    ['## A\n1. **B.** For the team: ask what kind: any.', /middle of a sent/],
    ['## A', /^There is nothing to import under this heading\.$/],
  ])('%s is refused', (text, problem) => {
    expect(problems(readoutsFromText(text))[0]).toMatch(problem);
  });

  test('one version, or no heading, says what to paste', () => {
    for (const reader of ['sponsor', 'team']) {
      const text = versionText(readoutOf(), reader, '');
      expect(readoutsFromText(text).problem).toMatch(
        /^This looks like one ver/,
      );
    }
    const bare = readoutOf({ asOf: '', facts: factsOf('A') });
    expect(readoutsFromText(versionText(bare, 'team', '')).problem).toMatch(
      /^This looks like one version/,
    );
    expect(readoutsFromText('some words').problem).toMatch(/^No readouts/);
  });
});

test('the example in SKILL.md is ready, with no errors and a problem', () => {
  const { found } = readoutsFromText(skill);
  expect(found).toMatchObject([
    {
      title: 'Longer opening hours at the library',
      detail: '3 facts.',
      status: 'Ready',
    },
  ]);
  const [{ value }] = found;
  expect(value.facts.some(({ kind }) => kind === 'problem')).toBe(true);
  // It is written the way "Copy as Markdown" writes it.
  expect(skill).toContain(toMarkdown(value));
});

test('what SKILL.md says about marks, limits and words is what import does', () => {
  const pick = (start) =>
    skill.match(new RegExp(`(?<=\`)${start}[^\`]*(?=\`)`))[0];
  const { found } = readoutsFromText(
    `## A
1. ${pick('\\*\\*The new')} Kind: Problem.
2. ${pick('\\*\\*\\(no')}
3. ${pick('\\*\\*The parts')}`,
  );
  expect(found[0].value.facts).toMatchObject([
    { text: 'The new form asks Who gets it: me or my boss', kind: 'problem' },
    { text: '', goesTo: 'both' },
    { text: 'The parts come from Smith Inc.' },
  ]);
  for (const limit of [
    TITLE_LIMIT,
    FACT_LIMIT,
    ...Object.values(LIMITS),
    ...Object.values(FACT_LIMITS),
  ]) {
    expect(skill).toMatch(new RegExp(`\\b${limit}\\b`));
  }
  for (const status of Object.values(STATUS)) {
    expect(skill).toMatch(new RegExp(`- ${status}( \\(|\\n)`));
  }
});

describe('what the preview says', () => {
  const read = (...lines) => readoutsFromCsv(lines.join('\n'));

  test('a file without either column names both', () => {
    expect(read('kind', 'x')).toEqual({
      problem: 'The file has no "readout" or "fact" column. Nothing was added.',
    });
  });

  test('how many facts there are, and whether it is ready', () => {
    const [ready] = readoutsFromText(toMarkdown(readoutOf())).found;
    expect(ready).toMatchObject({ status: 'Ready', ready: true });
    const { found } = read('readout,fact', 'One,A', 'Two,A', 'Two,B');
    expect(found.map(({ detail }) => detail)).toEqual(['1 fact.', '2 facts.']);
    expect(found[0]).toMatchObject({
      status: 'Finish the facts',
      ready: false,
    });
  });

  test('30 facts can be read', () => {
    const [{ detail }] = read('readout,fact', ...Array(30).fill('One,A')).found;
    expect(detail).toBe('30 facts.');
  });

  const long = 'x'.repeat(241);
  test.each([
    [`${'x'.repeat(81)},A,,,`, 'The title is 81 characters. The limit is 80.'],
    [`One,A,${long},,`, '"Bottom line" is 241 characters. The limit is 240.'],
    [
      `One,A,,${'x'.repeat(61)},`,
      '"By when" is 61 characters. The limit is 60.',
    ],
    [
      `One,A,,,${long}`,
      'Row 2: "What it means for the team" is 241 characters. The limit is 240.',
    ],
  ])('%#. which text is too long', (line, problem) => {
    const names = 'readout,fact,bottom line,by when,for the team';
    expect(problems(read(names, line))).toEqual([problem]);
  });

  test('text it cannot use is cut after 60 characters', () => {
    const say = (words) => problems(readoutsFromText(`## A\n${words}`))[0];
    const start = 'This is not part of a readout: ';
    expect(say('x'.repeat(60))).toBe(`${start}"${'x'.repeat(60)}"`);
    expect(say('x'.repeat(61))).toBe(`${start}"${'x'.repeat(60)}..."`);
  });
});

describe('small differences in pasted text', () => {
  const fact = (line) => {
    const { found } = readoutsFromText(`## A\n1. **B.** ${line}`);
    return found[0].problem ?? found[0].value.facts[0];
  };

  test('spaces and commas between the parts', () => {
    expect(fact('Kind: Problem.  who gets it: team.')).toMatchObject({
      kind: 'problem',
      goesTo: 'team',
    });
    expect(fact('Kind: Problem ,  Who gets it: Team')).toMatchObject({
      kind: 'problem',
      goesTo: 'team',
    });
    expect(fact('For the sponsor: a, b; c, For the team: d, e')).toMatchObject({
      sponsor: 'a, b; c',
      team: 'd, e',
    });
  });

  test('a period of its own inside a text stays', () => {
    const typed = readoutOf({ facts: factsOf('back\\. More | good') });
    expect(values(readoutsFromText(toMarkdown(typed)))).toEqual([plain(typed)]);
  });

  test('lines below each other without marks are lines of their own', () => {
    const { found } = readoutsFromText(
      '## A\nAs of: today\nBottom line: It works\n1. **B.**\nBy when: Friday',
    );
    expect(found[0].value).toMatchObject({
      asOf: 'today',
      bottomLine: 'It works',
      needBy: 'Friday',
      facts: [{ text: 'B' }],
    });
  });

  test('a need that is not one is shown as it is', () => {
    const { found } = readoutsFromText(
      '## A\nNeeded from the sponsor: e.g. money.',
    );
    expect(found[0].problem).toContain(
      '"Needed from the sponsor": "e.g. money" is not what you need.',
    );
  });
});

test('words for nothing are read as nothing, with spaces around them too', () => {
  const [readout] = values(
    readoutsFromCsv('readout,fact\nA, (No words yet) \n'),
  );
  expect(readout.facts.map(({ text }) => text)).toEqual(['']);
});
