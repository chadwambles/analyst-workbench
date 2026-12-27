import { describe, expect, test } from 'vitest';
import { resultPlain, resultText, tableOf } from './result.js';
import { PAY, resultOf } from './testResult.js';

const MILLION = { old: '1,000,000', new: '1,000,000', planned: '2,000,000' };
const REASON = 'One server was down for a day.';
const FLAG =
  'Don\'t decide on this yet. There is a problem with how the test was run. See "Keep in mind" below.';
const FEW =
  'The counts are very small, so one or two people more or less change a lot.';

// The text on one line, without the "-" of a list. Whether a sentence has a line of
// its own is not in the spec.
const oneLine = (text) => text.replace(/^- /gm, '').replace(/\s+/g, ' ').trim();
const read = (...parts) => oneLine(resultPlain(resultOf(...parts)));
// The points under a heading.
function pointsUnder(heading, item) {
  const lines = resultPlain(item).split('\n');
  const start = lines.indexOf(heading);
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => !line.startsWith('- '));
  return (end === -1 ? rest : rest.slice(0, end)).map((line) => line.slice(2));
}
const canSay = (...parts) => pointsUnder('You can say', resultOf(...parts));
const cannotSay = (...parts) =>
  pointsUnder("You can't say", resultOf(...parts));
const keepInMind = (...parts) =>
  pointsUnder('Keep in mind', resultOf(...parts));
const counts = (oldCount, newCount, more = {}) => ({
  oldCount,
  newCount,
  ...more,
});

describe('R13: what you can say', () => {
  test('AC-32: has every part in the order of the spec', () => {
    // 1 - 0.95² = 0.0975
    expect(oneLine(resultPlain(PAY))).toMatch(
      /^Pay button at the top What we changed: The pay button is at the top of the cart too\.? Paid for an order: 480 of 4,000 people with the old version \(12 percent\), and 560 of 4,000 with the new version \(14 percent\)\. The new version did better: up 2 points\. The real difference is likely a rise of 0\.5 to 3\.5 points\. It could also be less than the 1 point that matters to you\. You can say In this test, a larger share of people did this with the new version: "Paid for an order"\. That is unlikely to be only luck\. You can't say "The difference is exactly 2 points\." "It will stay this way later, or with other people\." "One of the other numbers shows a winner\." Keep in mind We counted 2 numbers\. Only the main one decides, and the others are ideas for the next test\. Even without any real difference, there is a chance of up to about 10 percent that at least one of them looks better or worse\.$/,
    );
  });

  test('AC-32: as Markdown, and the same as plain text without marks', () => {
    const text = resultText(PAY);
    expect(text).toMatch(/^# Pay button at the top\n\n/);
    expect(text).toContain(
      '\n## You can say\n\n- In this test, a larger share',
    );
    expect(text).toContain(
      '\n## You can\'t say\n\n- "The difference is exactly',
    );
    expect(text).toContain('\n## Keep in mind\n\n- We counted 2 numbers.');
    const withoutMarks = text
      .replace(/^(?:#+|[-*]) /gm, '')
      .replaceAll('**', '');
    expect(oneLine(withoutMarks)).toBe(oneLine(resultPlain(PAY)));
    expect(resultPlain(PAY)).not.toMatch(/[#*]/);
  });

  test.each([
    ['nothing under "What you changed"', [{ changed: '' }]],
    ['only spaces there', [{ changed: '   ' }]],
    ['no numbers', [{}, []]],
    ['no people', [{ old: '' }]],
    ['0 people', [{ new: '0' }]],
    ['a number without a name', [{}, [{ what: '  ' }]]],
    ['a count that is not good', [{}, [{ newCount: '4,001' }]]],
    ['no main number', [{}, [{ main: 'no' }, 'Asked for help']]],
    [
      'a main number that is not good, next to one that is',
      [{}, [{ oldCount: '' }, 'Asked for help']],
    ],
  ])('there is nothing with %s', (_, parts) => {
    expect(resultText(resultOf(...parts))).toBe('');
    expect(resultPlain(resultOf(...parts))).toBe('');
  });

  test('it is there before the rest is filled in', () => {
    const text = read({ planned: '', looked: '', picked: '' });
    expect(text).toContain('up 2 points');
    expect(text).not.toContain('Keep in mind');
  });

  test('the main number is in it, wherever it is', () => {
    const text = read({}, [
      { what: 'Asked for help', main: 'no' },
      { main: 'yes', ...counts('400', '560') },
    ]);
    // 400 of 4,000 is 10 percent.
    expect(text).toContain(
      'Paid for an order: 400 of 4,000 people with the old version (10 percent)',
    );
    expect(text).not.toContain('Asked for help');
  });

  test('numbers get commas, also when they were typed without', () => {
    expect(
      read({ old: '4000', new: '4000' }, [counts('1480', '1700')]),
    ).toContain(
      '1,480 of 4,000 people with the old version (37 percent), and 1,700 of 4,000 with the new version (42.5 percent).',
    );
  });

  test.each([
    ['x'.repeat(60), 'x'.repeat(60)],
    ['x'.repeat(61), `${'x'.repeat(60)}...`],
  ])('R7: a name is cut at 60: %s', (what, shown) => {
    expect(read({}, [{ what }])).toContain(` ${shown}: 480 of 4,000 people`);
  });

  // The ranges were worked out apart from the code, see stats.test.js.
  test.each([
    [
      'AC-17: better',
      [{}, [counts('480', '560')]],
      'The new version did better: up 2 points. The real difference is likely a rise of 0.5 to 3.5 points.',
    ],
    [
      'worse',
      [{}, [counts('560', '480')]],
      'The new version did worse: down 2 points. The real difference is likely a drop of 0.5 to 3.5 points.',
    ],
    [
      'AC-19: up, when fewer is good',
      [{}, [counts('480', '560', { good: 'fewer' })]],
      'The new version did worse: up 2 points. The real difference is likely a rise of 0.5 to 3.5 points.',
    ],
    [
      'down, when fewer is good',
      [{}, [counts('560', '480', { good: 'fewer' })]],
      'The new version did better: down 2 points. The real difference is likely a drop of 0.5 to 3.5 points.',
    ],
    [
      'one point',
      [{}, [counts('40', '80')]],
      'The new version did better: up 1 point. The real difference is likely a rise of 0.5 to 1.6 points.',
    ],
    [
      'AC-20: a range that holds 0',
      [{}, [counts('480', '500')]],
      'Too close to call: up 0.5 points. The real difference is likely between a drop of 0.9 points and a rise of 1.9 points.',
    ],
    [
      'the same the other way around',
      [{}, [counts('500', '480')]],
      'Too close to call: down 0.5 points. The real difference is likely between a drop of 1.9 points and a rise of 0.9 points.',
    ],
    [
      'one point that is too close to call',
      [{}, [counts('400', '440')]],
      'Too close to call: up 1 point. The real difference is likely between a drop of 0.3 points and a rise of 2.3 points.',
    ],
    [
      'no difference at all',
      [{}, [counts('480', '480')]],
      'Too close to call: no difference. The real difference is likely between a drop of 1.4 points and a rise of 1.4 points.',
    ],
    [
      'AC-21: a difference of 0.02',
      [MILLION, [counts('200,000', '200,200')]],
      'Too close to call: up 0.02 points. The real difference is likely between a drop of 0.09 points and a rise of 0.13 points.',
    ],
  ])('%s', (_, parts, verdict) => {
    expect(read(...parts)).toContain(verdict);
  });

  describe('AC-22: the smallest difference that matters', () => {
    const LOW =
      'Even at the low end, that is at least the 1 point that matters to you.';
    const LESS = 'That is likely less than the 1 point that matters to you.';
    const MAYBE = 'It could also be less than the 1 point that matters to you.';
    const SMALL =
      "If there is a difference, it's likely less than the 1 point that matters to you.";
    const OPEN =
      'A difference that matters to you is still possible. This test was too small to rule it out.';
    const ALL = [LOW, LESS, MAYBE, SMALL, OPEN];

    test.each([
      ['2.6 to 5.4', {}, ['400', '560'], LOW],
      ['-5.4 to -2.6', {}, ['560', '400'], LOW],
      ['0.1 to 0.3', MILLION, ['100,000', '102,000'], LESS],
      ['-0.3 to -0.1', MILLION, ['102,000', '100,000'], LESS],
      ['0.5 to 3.5', {}, ['480', '560'], MAYBE],
      ['-3.5 to -0.5', {}, ['560', '480'], MAYBE],
      ['-0.09 to 0.13', MILLION, ['200,000', '200,200'], SMALL],
      ['-0.9 to 1.9', {}, ['480', '500'], OPEN],
      ['-1.9 to 0.9', {}, ['500', '480'], OPEN],
      ['-1.4 to 1.4', {}, ['480', '480'], OPEN],
    ])('a range of %s', (_, fields, both, words) => {
      const text = read({ ...fields, matters: '1' }, [counts(...both)]);
      expect(ALL.filter((one) => text.includes(one))).toEqual([words]);
      const without = read(fields, [counts(...both)]);
      expect(ALL.filter((one) => without.includes(one))).toEqual([]);
    });
  });

  describe('what you can and what you can not say', () => {
    const LUCK = 'That is unlikely to be only luck.';
    const LATER = '"It will stay this way later, or with other people."';
    const SAME = '"Both versions perform the same."';

    test.each([
      [['480', '560'], 'more', 'larger', '2 points'],
      [['480', '560'], 'fewer', 'larger', '2 points'],
      [['560', '480'], 'more', 'smaller', '2 points'],
      [['560', '480'], 'fewer', 'smaller', '2 points'],
      [['40', '80'], 'more', 'larger', '1 point'],
    ])('%j, and %s is good', (both, good, share, points) => {
      const parts = [{}, [counts(...both, { good })]];
      expect(canSay(...parts)).toEqual([
        `In this test, a ${share} share of people did this with the new version: "Paid for an order". ${LUCK}`,
      ]);
      expect(cannotSay(...parts)).toEqual([
        `"The difference is exactly ${points}."`,
        LATER,
      ]);
    });

    const BETTER = '"The new version is better, because it was ahead."';
    const WORSE = '"The new version is worse, because it was behind."';
    test.each([
      [['480', '500'], 'more', [SAME, BETTER]],
      [['500', '480'], 'more', [SAME, WORSE]],
      [['480', '500'], 'fewer', [SAME, WORSE]],
      [['500', '480'], 'fewer', [SAME, BETTER]],
      [['480', '480'], 'more', [SAME]],
    ])('AC-20: %j is too close, and %s is good', (both, good, points) => {
      const parts = [{}, [counts(...both, { good })]];
      expect(canSay(...parts)).toEqual([
        "This test doesn't show which version is better.",
      ]);
      expect(cannotSay(...parts)).toEqual(points);
    });

    test('with two numbers there is one more thing you can not say', () => {
      const last = '"One of the other numbers shows a winner."';
      expect(cannotSay({}, ['A', 'B']).at(-1)).toBe(last);
      expect(cannotSay({}, [counts('480', '500'), 'B'])).toEqual([
        SAME,
        BETTER,
        last,
      ]);
    });
  });

  // 900 of 9,000 is 10 percent, and 150 of 1,000 is 15 percent.
  test('groups of another size: it is about the share, not the number', () => {
    const fields = { old: '9000', new: '1000', split: '10', planned: '10000' };
    expect(canSay(fields, [counts('900', '150')])[0]).toMatch(
      /^In this test, a larger share of people did this/,
    );
    const back = { old: '1000', new: '9000', split: '90', planned: '10000' };
    expect(canSay(back, [counts('150', '900')])[0]).toMatch(
      /^In this test, a smaller share of people did this/,
    );
  });

  test.each([
    ['stopped', { looked: 'stopped' }],
    ['stopped, with a reason', { looked: 'stopped', whyEnd: REASON }],
    ['picked after', { picked: 'after', whyPicked: REASON }],
    ['the sizes', { new: '3,600', planned: '7,600', whySize: REASON }],
  ])('with a problem it can still be luck: %s', (_, fields) => {
    const [words] = canSay(fields, ['A', 'B']);
    expect(words).toContain('that could still be luck.');
    expect(words).not.toContain('unlikely');
  });

  test('a test that is not finished says so first', () => {
    const line =
      "Mine This isn't finished yet. Something about the test still has to be filled in. What we changed:";
    for (const fields of [{ planned: '' }, { looked: '' }, { matters: 'x' }]) {
      expect(read(fields)).toContain(line);
    }
    expect(read({ picked: '' }, ['A', 'B'])).toContain(line);
    expect(read()).not.toContain("isn't finished");
    // A problem is worse.
    expect(read({ looked: '', planned: '0' })).not.toContain("isn't finished");
  });

  test('a difference too small to write is no difference', () => {
    const fields = { old: '1000000000', new: '1000000000', planned: '0' };
    const number = [counts('500000000', '500000001')];
    expect(read(fields, number)).toContain('Too close to call: no difference.');
    expect(cannotSay(fields, number)).toEqual([
      '"Both versions perform the same."',
    ]);
  });

  test('a range never looks as if it has no width, or is past what matters', () => {
    // Worked out apart from the code: 0.1589 to 0.2411.
    expect(
      read({ old: '400000', new: '400000', planned: '800000' }, [
        counts('4000', '4800'),
      ]),
    ).toContain('likely a rise of 0.15 to 0.25 points.');
    // 0.95 is less than 1.
    expect(
      read({ old: '2000', new: '2000', planned: '4000', matters: '1' }, [
        counts('220', '280'),
      ]),
    ).toMatch(/a rise of 0\.95 to 5\.\d+ points\. It could also be less than/);
  });

  describe('what to keep in mind', () => {
    const SIZE =
      'The groups were not the size they should be: 4,000 and 3,600, instead of about 3,800 and 3,800.';
    const UNEVEN = { new: '3,600', planned: '7,600' };
    const FEW_ROW = [counts('9', '40')];

    test('nothing, when there is nothing', () => {
      expect(keepInMind()).toBeNull();
      expect(read()).not.toContain(FLAG);
    });

    test.each([
      ['AC-24: the sizes', UNEVEN, undefined, 'whySize', SIZE],
      ['AC-26: few people', {}, FEW_ROW, 'whyFew', FEW],
      [
        'AC-28: stopped',
        { looked: 'stopped' },
        undefined,
        'whyEnd',
        'The test was stopped because of what someone saw.',
      ],
      [
        'AC-27: no plan',
        { planned: '0' },
        undefined,
        'whyEnd',
        'Nobody planned how many people to include.',
      ],
      [
        'AC-28: too early',
        { old: '3800', new: '3800', planned: '10000' },
        undefined,
        'whyEnd',
        'The test ended with 7,600 of the 10,000 planned people.',
      ],
    ])('AC-31: %s, and a reason', (_, fields, numbers, why, line) => {
      expect(keepInMind(fields, numbers)).toEqual([line]);
      expect(read(fields, numbers)).toMatch(
        /^Mine Don't decide on this yet\. There is a problem with how the test was run\. See "Keep in mind" below\. What we changed: /,
      );
      expect(read({ ...fields, [why]: '  ' }, numbers)).toContain(FLAG);

      const closed = { ...fields, [why]: REASON };
      expect(keepInMind(closed, numbers)).toEqual([
        `${line} Our reason: ${REASON}`,
      ]);
      expect(read(closed, numbers)).not.toContain(FLAG);
    });

    test('AC-30: picked after seeing the results', () => {
      const line = 'The main number was picked after seeing the results.';
      const two = ['A', 'B'];
      expect(keepInMind({ picked: 'after' }, two)[0]).toBe(line);
      expect(read({ picked: 'after' }, two)).toContain(FLAG);
      const closed = { picked: 'after', whyPicked: REASON };
      expect(keepInMind(closed, two)[0]).toBe(`${line} Our reason: ${REASON}`);
      expect(read(closed, two)).not.toContain(FLAG);
      // With one number there was nothing to pick.
      expect(keepInMind({ picked: 'after' })).toBeNull();
    });

    test.each([
      [
        'looked',
        'Someone looked at the results before the end, but the test kept going.',
      ],
      ['unknown', 'Nobody knows if someone looked before the end.'],
    ])('AC-29: "%s" is named, and not flagged', (looked, line) => {
      expect(keepInMind({ looked })).toEqual([line]);
      expect(read({ looked })).not.toContain(FLAG);
    });

    test('many more people than planned are named, and not flagged', () => {
      const line =
        'The test had 8,000 people, and 800 were planned. Going on until the numbers look good is also a way to be lucky.';
      expect(keepInMind({ planned: '800' })).toEqual([line]);
      expect(read({ planned: '800' })).not.toContain(FLAG);
      // 7,620 x 1.05 = 8,001
      expect(keepInMind({ planned: '7620' })).toBeNull();
      expect(keepInMind({ planned: '7600' })).not.toBeNull();
    });

    test('only the first way in which it ended early is named', () => {
      expect(keepInMind({ looked: 'stopped', planned: '0' })).toEqual([
        'The test was stopped because of what someone saw.',
      ]);
    });

    test('the expected sizes go by the split, the old version first', () => {
      // 7,600 x 0.75 = 5,700 and 7,600 x 0.25 = 1,900
      expect(keepInMind({ ...UNEVEN, split: '25' })).toEqual([
        'The groups were not the size they should be: 4,000 and 3,600, instead of about 5,700 and 1,900.',
      ]);
      // 9,000 x 0.3333 = 2,999.7
      const fields = { old: '5000', split: '33.33', planned: '9,000' };
      expect(keepInMind(fields)).toEqual([
        'The groups were not the size they should be: 5,000 and 4,000, instead of about 6,000 and 3,000.',
      ]);
    });

    test('a reason for something that was not flagged is left out', () => {
      const all = ['whySize', 'whyFew', 'whyEnd', 'whyPicked'];
      const reasons = Object.fromEntries(all.map((why) => [why, REASON]));
      expect(read(reasons)).not.toContain('Our reason');
    });

    test('one flag that is still open is enough, and all are in order', () => {
      const fields = {
        ...UNEVEN,
        planned: '10,000',
        looked: 'looked',
        picked: 'after',
        whySize: REASON,
        whyFew: REASON,
        whyEnd: REASON,
      };
      const numbers = [counts('9', '40'), 'B', 'C'];
      expect(read(fields, numbers)).toContain(FLAG);
      expect(keepInMind(fields, numbers)).toEqual([
        `${SIZE} Our reason: ${REASON}`,
        `${FEW} Our reason: ${REASON}`,
        `The test ended with 7,600 of the 10,000 planned people. Our reason: ${REASON}`,
        'Someone looked at the results before the end, but the test kept going.',
        'The main number was picked after seeing the results.',
        // 1 - 0.95³ = 0.1426
        'We counted 3 numbers. Only the main one decides, and the others are ideas for the next test. Even without any real difference, there is a chance of up to about 14 percent that at least one of them looks better or worse.',
      ]);
    });

    test.each([
      [2, 10], // 0.0975
      [3, 14], // 0.1426
      [4, 19], // 0.1855
      [20, 64], // 0.6415
    ])(
      'AC-34: %i numbers give a chance of about %i percent',
      (many, chance) => {
        expect(keepInMind({}, Array(many).fill('Some'))).toEqual([
          `We counted ${many} numbers. Only the main one decides, and the others are ideas for the next test. Even without any real difference, there is a chance of up to about ${chance} percent that at least one of them looks better or worse.`,
        ]);
      },
    );
  });

  test('AC-23: "proven" is never in it', () => {
    const results = [
      ['400', '560'],
      ['560', '400'],
      ['480', '500'],
      ['480', '480'],
      ['9', '40'],
    ].flatMap((both) =>
      ['no', 'looked', 'stopped', 'unknown'].map((looked) =>
        resultOf({ looked, matters: '1' }, [counts(...both), 'B']),
      ),
    );
    for (const result of results) {
      expect(resultPlain(result)).toContain('You can say');
      expect(resultPlain(result) + resultText(result)).not.toMatch(/proven/i);
    }
  });
});

describe('R14: the numbers side by side', () => {
  const cells = (...parts) =>
    tableOf(resultOf(...parts)).map((row) => row.cells);
  const verdicts = (...parts) => cells(...parts).map((row) => row.at(-1));

  test('AC-33: a row for each number', () => {
    expect(tableOf(PAY).map((row) => row.cells)).toEqual([
      [
        'Paid for an order',
        '12 percent (480)',
        '14 percent (560)',
        '+2',
        '+0.5 to +3.5',
        'Better',
      ],
      [
        'Asked for help',
        '2.3 percent (92)',
        '2.2 percent (88)',
        '-0.1',
        '-0.8 to +0.6',
        'Too close to call',
      ],
    ]);
  });

  test.each([
    [
      'AC-18: the published example',
      [{ old: '80', new: '70' }, [counts('48', '56')]],
      ['60 percent (48)', '80 percent (56)', '+20', '+5.2 to +33.4'],
    ],
    [
      'down',
      [{}, [counts('560', '480')]],
      ['14 percent (560)', '12 percent (480)', '-2', '-3.5 to -0.5'],
    ],
    [
      'no difference',
      [{}, [counts('480', '480')]],
      ['12 percent (480)', '12 percent (480)', '0', '-1.4 to +1.4'],
    ],
    [
      'AC-21: a small one, with commas that were not typed',
      [MILLION, [counts('200000', '200200')]],
      ['20 percent (200,000)', '20.02 percent (200,200)', '+0.02'].concat(
        '-0.09 to +0.13',
      ),
    ],
  ])('%s', (_, parts, expected) => {
    expect(cells(...parts)[0].slice(1, 5)).toEqual(expected);
  });

  test.each([
    [['480', '560'], 'more', 'Better', 'Maybe better. Test it again.'],
    [['480', '560'], 'fewer', 'Worse', 'Maybe worse. Test it again.'],
    [['560', '480'], 'more', 'Worse', 'Maybe worse. Test it again.'],
    [['560', '480'], 'fewer', 'Better', 'Maybe better. Test it again.'],
    [['480', '500'], 'more', 'Too close to call', 'Too close to call'],
    // Fewer than 10 people, for the main number and for another.
    [['9', '60'], 'more', 'Better', 'Too few people'],
    [['60', '9'], 'more', 'Worse', 'Too few people'],
    [['3991', '3900'], 'more', 'Worse', 'Too few people'],
  ])('%j, and %s is good', (both, good, main, other) => {
    const row = counts(...both, { good });
    expect(verdicts({}, [row, row])).toEqual([main, other]);
    // A number on its own is the main one.
    expect(verdicts({}, [row])).toEqual([main]);
  });

  test('a number that can not be worked out has no row', () => {
    const numbers = ['A', { what: ' ' }, { newCount: '4,001' }, 'D'];
    expect(cells({}, numbers).map(([what]) => what)).toEqual(['A', 'D']);
    expect(tableOf(resultOf({ old: '' }))).toEqual([]);
    expect(tableOf(resultOf({}, []))).toEqual([]);
  });

  test('it is there without anything under "What you changed"', () => {
    expect(tableOf(resultOf({ changed: '' }))).toHaveLength(1);
  });
});
