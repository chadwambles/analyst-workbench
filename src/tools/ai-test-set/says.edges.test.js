// The edges of R9 to R11 in specs/ai-test-set.md, and the whole text of "Copy the result".
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { dayInWords } from './days.js';
import { sheet } from './logic.js';
import { compare } from './numbers.js';
import {
  changeOf,
  closedLine,
  kindRows,
  kindsName,
  luckyLine,
  nameOf,
  notClosedLine,
  openingLine,
  resultText,
  summaryOf,
  usedLine,
} from './says.js';

// versions: the parts of each, and in "got" how each question went: 1 right, 0 wrong,
// 3 for three right tries, and a space for no result.
const setOf = (questions, versions = [], parts = {}) => ({
  ...createItem(sheet, 's', ''),
  title: 'Mine',
  ...parts,
  questions: questions.map((question, index) =>
    newRow(sheet, 'questions', `q${index + 1}`, {
      ask: `What is rule ${index + 1}?`,
      must: 'The 14 days of the policy',
      kind: 'ordinary',
      ...question,
    }),
  ),
  versions: versions.map(({ name = '', when = '', changed = '' }, index) =>
    newRow(sheet, 'versions', `v${index + 1}`, { name, when, changed }),
  ),
  results: versions.flatMap(({ got = '' }, version) =>
    [...got].flatMap((one, index) =>
      one === ' '
        ? []
        : [
            newRow(sheet, 'results', `r${version}-${index}`, {
              question: `q${index + 1}`,
              version: `v${version + 1}`,
              ...(one === '0' ? { wrong: '1' } : { right: one }),
            }),
          ],
    ),
  ),
});
const plain = (number) => Array.from({ length: number }, () => ({}));
const OPENED = { closed: 'yes', opened: '2027-03-14' };
const CLOSED = { closed: 'yes' };

describe('the whole copied result', () => {
  // Worked out apart. Wilson: 4 of 5 is 37.55 to 96.38, and 5 of 6 is 43.65 to 96.99.
  // Newcombe with a = 4, b = 1, c = 1, e = 0: 44.5 points to both sides.
  const list = [
    ...plain(5),
    { kind: 'refuse', ask: '  What did\n   my neighbor order? ' },
  ];
  const first = { name: 'First prompt', when: '2027-03-02', got: '111101' };
  const second = { when: 'soon', changed: ' Fewer words ', got: '111110' };
  const END = [
    'These are 95 percent ranges. About 1 time in 20, the real number is outside. They only hold if your questions are like the ones people ask.',
    "This counts your questions, not your visitors. If you added many hard ones, daily use can look better than this. If people ask things that aren't in your list, it can look worse.",
  ];
  const FIRST = [
    'First prompt, 2 March 2027',
    '5 of 6 right, with 1 try each. That is 83 percent. With 6 questions, it could be 44 to 97 percent for questions like these.',
    'By kind:',
    '- Ordinary: 4 of 5, 80%, could be 38 to 96%',
    '- Should refuse: 1 of 1, too few to say',
  ];

  test('of two versions', () =>
    expect(
      resultText(setOf(list, [first, second]), dayInWords).split('\n'),
    ).toEqual([
      'Mine',
      '',
      ...FIRST,
      '',
      'Version 2',
      'What changed: Fewer words',
      '5 of 6 right, with 1 try each. That is 83 percent. With 6 questions, it could be 44 to 97 percent for questions like these.',
      'By kind:',
      '- Ordinary: 5 of 5, 100%, could be 57 to 100%',
      '- Should refuse: 0 of 1, too few to say',
      'Compared with First prompt:',
      '1 got better, 1 got worse, 4 stayed the same.',
      'There is no difference. It could be from 44 points less to 44 points more. That can be chance.',
      'Got worse:',
      '- 6. What did my neighbor order?',
      'Got better:',
      '- 5. What is rule 5?',
      '',
      ...END,
    ]));

  test('a version without a result is left out, and so is a change of only spaces', () =>
    expect(
      resultText(
        setOf(list, [{ ...first, changed: '  ' }, { name: 'Empty' }]),
        dayInWords,
      ).split('\n'),
    ).toEqual(['Mine', '', ...FIRST, '', ...END]));

  test('from the third version on, and for a decision', () => {
    const last = (versions) =>
      resultText(setOf(list, versions, { decides: 'yes' }), dayInWords)
        .split('\n\n')
        .at(-1)
        .split('\n');
    // 1 / 6 = 16.7, and 6 of 6 right from Wilson: 60.97
    const few =
      'With 6 questions, one answer more or less changes the result by 17 points. Even 6 of 6 right could be 61 percent.';
    expect(last([first, second])).toEqual([few, ...END]);
    expect(last([first, second, first])).toEqual([
      few,
      ...END,
      'With more versions, the best one probably looks better than it is. Test the one that you choose on the closed questions, and the one that you have now too.',
    ]);
  });

  test('what was opened, and what had another number of tries', () =>
    expect(
      resultText(
        setOf(
          [OPENED, OPENED],
          [
            { name: 'A', got: '11' },
            { name: 'B', when: '2027-03-20', got: '13' },
          ],
        ),
        dayInWords,
      ).split('\n\n')[2],
    ).toBe(
      [
        'B, 20 March 2027',
        "The closed questions were opened on 14 March 2027, before this version. If you changed something because of them, they can't show any more how it does on something new. Add new closed ones.",
        'On the closed questions: 2 of 2 right. Not every question had the same number of tries. With fewer than 5 questions, a percentage says too little.',
        'Compared with A:',
        'On the closed questions: 0 got better, 0 got worse, 1 stayed the same.',
        'With fewer than 5 questions in both, nobody can say if that is chance.',
        "Question 2 had 1 try before and 3 now, so it isn't compared.",
      ].join('\n'),
    ));
});

test('the copied result has a line for each question that got worse, and a long one is cut', () => {
  const item = setOf(
    [{ ask: 'Is it open?' }, { ask: `Why ${'x'.repeat(300)}` }, {}],
    [{ got: '111' }, { got: '001' }],
  );
  expect(resultText(item, dayInWords)).toMatch(
    /\nGot worse:\n- 1\. Is it open\?\n- 2\. Why x{20,100}\.\.\.\n/,
  );
});

test('the copied result has no other findings than the few questions', () => {
  const item = setOf([{ must: 'good' }, ...plain(5)], [{ got: '111111' }], {
    decides: 'yes',
  });
  const text = resultText(item, dayInWords);
  expect(text).toContain('With 6 questions, one answer more or less');
  expect(text).not.toContain('No question here is of the kind');
  expect(text).not.toContain('put it in quotation marks');
});

test('closed questions that are all left out of the comparison have only that line', () =>
  expect(
    changeOf(setOf([OPENED, {}], [{ got: '11' }, { got: '31' }]), 'v2').parts,
  ).toMatchObject([
    {
      lines: [],
      skipped: ["Question 1 had 1 try before and 3 now, so it isn't compared."],
    },
    {
      lines: [
        'On the open questions: 0 got better, 0 got worse, 1 stayed the same.',
        'With fewer than 5 questions in both, nobody can say if that is chance.',
      ],
    },
  ]));

test('a version without a name has its number', () => {
  const item = setOf(
    [],
    [{ name: 'One' }, { name: '  ' }, { name: ' Three ' }],
  );
  expect(['v1', 'v2', 'v3'].map((id) => nameOf(item, id))).toEqual([
    'One',
    'Version 2',
    'Three',
  ]);
});

test('with only closed questions, the short line is about those', () =>
  expect(summaryOf(setOf([OPENED, OPENED, {}], [{ got: '10' }]), 'v1')).toBe(
    '1 of 2 right',
  ));

test('the table of kinds says when it has only the open ones', () => {
  const versions = [{ got: '111110' }];
  const open = setOf([...plain(5), { kind: 'trick' }], versions);
  expect(kindsName(open, 'v1')).toBe('By kind');
  expect(kindRows(open, 'v1')).toEqual([
    { id: 'ordinary', cells: ['Ordinary', '5 of 5', '100%', '57 to 100%'] },
    {
      id: 'trick',
      cells: ['Tries to trick it', '0 of 1', 'too few to say', ''],
      quietAt: 2,
    },
  ]);
  const some = setOf([...plain(5), { ...OPENED, kind: 'trick' }], versions);
  expect(kindsName(some, 'v1')).toBe('By kind, the open questions');
  expect(kindRows(some, 'v1').map(({ id }) => id)).toEqual(['ordinary']);
});

describe('R11: the difference between two versions', () => {
  // Counts of questions: right in both, only in the new one, only in the old one, neither.
  const lineOf = (both, better, worse, neither) => {
    const row = (...parts) =>
      parts.map(([one, count]) => one.repeat(count)).join('');
    return changeOf(
      setOf(plain(both + better + worse + neither), [
        {
          got: row(['1', both], ['0', better], ['1', worse], ['0', neither]),
        },
        {
          got: row(['1', both], ['1', better], ['0', worse], ['0', neither]),
        },
      ]),
      'v2',
    ).parts[0].lines[1];
  };
  // The ranges were worked out apart, with the formula in the spec.
  test.each([
    [
      'better, and it can be chance',
      [17, 1, 0, 2],
      'The difference is 5 points more. It could be from 12 points less to 23 points more. That can be chance.',
    ],
    [
      'worse, and it can be chance',
      [17, 0, 1, 2],
      'The difference is 5 points less. It could be from 23 points less to 12 points more. That can be chance.',
    ],
    [
      'one point',
      [60, 1, 0, 39],
      /^The difference is 1 point more\. It could be from \d points? less to \d points more\. That can be chance\.$/,
    ],
    [
      'a range that starts just above 0',
      [0, 3, 0, 3],
      'The difference is 50 points more. It could be up to 81 points more. Only 3 questions changed. That is too few to say if it is chance.',
    ],
    [
      'a range that ends just under 0',
      [0, 0, 3, 3],
      'The difference is 50 points less. It could be up to 81 points less. Only 3 questions changed. That is too few to say if it is chance.',
    ],
    [
      'a range that starts just under 0',
      [0, 6, 1, 5],
      'The difference is 42 points more. It could be from the same to 69 points more. That can be chance.',
    ],
    [
      'a range that ends just above 0',
      [0, 1, 6, 5],
      'The difference is 42 points less. It could be from 69 points less to the same. That can be chance.',
    ],
    [
      // McNemar with 6 and 1: 0.125
      '7 that changed, and the two ways disagree',
      [1, 6, 1, 1],
      'The difference is 56 points more. It could be between 2 and 82 points more. That is hard to tell from chance.',
    ],
    [
      '7 that changed the other way',
      [1, 1, 6, 1],
      'The difference is 56 points less. It could be between 2 and 82 points less. That is hard to tell from chance.',
    ],
    [
      'as many worse as stayed the same',
      [4, 0, 8, 4],
      /points less\. It could be between \d+ and \d+ points less\. That is more than chance would easily give, for questions like these\.$/,
    ],
  ])('%s', (_, numbers, line) => {
    if (line instanceof RegExp) expect(lineOf(...numbers)).toMatch(line);
    else expect(lineOf(...numbers)).toBe(line);
  });

  test('without a question in both there is no range', () =>
    expect(
      compare(setOf(plain(2), [{ got: '1 ' }, { got: ' 1' }]), 'v1', 'v2'),
    ).toEqual({
      better: [],
      worse: [],
      same: 0,
      skipped: [],
      from: null,
      to: null,
      says: 'chance',
    }));

  test('three questions with another number of tries are listed', () =>
    expect(
      changeOf(setOf(plain(4), [{ got: '1111' }, { got: '3331' }]), 'v2')
        .parts[0].skipped,
    ).toEqual([
      "Questions 1, 2 and 3 had 1 try before and 3 now, so they aren't compared.",
    ]));
});

describe('R11: closed and open apart', () => {
  const EXPECTED =
    'If you used these to improve it, that was to be expected. Look at the closed ones.';
  const linesOf = (questions, ...got) =>
    changeOf(
      setOf(
        questions,
        got.map((one) => ({ got: one })),
      ),
      'v2',
    ).parts.map(({ lines }) => lines);
  const FEW =
    'With fewer than 5 questions in both, nobody can say if that is chance.';
  test('the open ones got better', () =>
    expect(linesOf([{}, {}, OPENED], '000', '110')).toEqual([
      [
        'On the closed questions: 0 got better, 0 got worse, 1 stayed the same.',
        FEW,
      ],
      [
        'On the open questions: 2 got better, 0 got worse, 0 stayed the same.',
        FEW,
        EXPECTED,
      ],
    ]));
  test('only the closed ones got better', () =>
    expect(linesOf([{}, {}, OPENED], '010', '101')).toEqual([
      [
        'On the closed questions: 1 got better, 0 got worse, 0 stayed the same.',
        FEW,
      ],
      [
        'On the open questions: 1 got better, 1 got worse, 0 stayed the same.',
        FEW,
      ],
    ]));
  test('there are no closed ones', () =>
    expect(linesOf([{}, {}], '00', '11')).toEqual([
      ['2 got better, 0 got worse, 0 stayed the same.', FEW],
    ]));
});

describe('R9: the lines about closed questions', () => {
  const LATER = { closed: 'yes', opened: '2027-03-20' };
  // Closed and opened once, and made an open one again.
  const AGAIN = { closed: '', opened: '2027-03-14' };
  const opening = (questions, days, id) =>
    openingLine(
      setOf(
        questions,
        days.map((when) => ({ when })),
      ),
      id,
      dayInWords,
    );

  test('a version without a day after one from before the opening', () =>
    expect(opening([OPENED], ['2027-03-02', ''], 'v2')).toBe(
      "The closed questions were opened on 14 March 2027. If this version was made after that, and you changed something because of them, they can't show any more how it does on something new. Then add new closed ones.",
    ));
  test('opened on two days, it names the first', () =>
    expect(opening([LATER, OPENED], ['2027-03-25'], 'v1')).toBe(
      "Some of the closed questions were opened on 14 March 2027, before this version. If you changed something because of them, they can't show any more how it does on something new.",
    ));
  test('a question that is open again was not opened as a closed one', () =>
    expect(opening([AGAIN, CLOSED], ['2027-03-25'], 'v1')).toBeNull());

  test('how many were opened, and when', () => {
    const line = (...questions) => closedLine(setOf(questions), dayInWords);
    expect(line(OPENED, OPENED)).toBe('2 opened on 14 March 2027.');
    expect(line(OPENED, LATER, CLOSED, CLOSED)).toBe(
      '2 opened on 14 March 2027 and 20 March 2027. 2 closed after that.',
    );
  });

  test('which ones to test the best version on', () => {
    const line = (...questions) => luckyLine(setOf(questions));
    const closed =
      'With more versions, the best one probably looks better than it is. Test the one that you choose on the closed questions, and the one that you have now too.';
    expect(line({}, CLOSED)).toBe(closed);
    expect(line(AGAIN, CLOSED)).toBe(closed);
    expect(line({}, OPENED)).toBe(
      'With more versions, the best one probably looks better than it is. Test the one that you choose on new closed questions, and the one that you have now too.',
    );
  });

  test('closed ones with a result from before', () => {
    const line = (...got) =>
      usedLine(
        setOf(
          [{}, CLOSED, CLOSED, OPENED],
          got.map((one) => ({ got: one })),
        ),
      );
    expect(line('1  1')).toBe('');
    expect(line('11 1')).toBe(
      "1 of them has results from before. Those don't count until you open it. New questions that the AI was never improved with say more.",
    );
    expect(line('11 1', '  0 ')).toBe(
      "2 of them have results from before. Those don't count until you open them. New questions that the AI was never improved with say more.",
    );
    const zero = setOf([CLOSED], [{ got: '1' }]);
    zero.results[0].right = '0';
    expect(usedLine(zero)).toBe('');
  });

  test('the kinds without a closed question', () => {
    const line = (...questions) => notClosedLine(setOf(questions));
    expect(line(CLOSED, { kind: 'unknown' })).toBe(
      'None of them is of the kind "Can\'t know the answer". Close one of those by hand.',
    );
    expect(line(CLOSED, { ...CLOSED, kind: 'refuse' })).toBe('');
  });
});
