import { expect, test } from 'vitest';
import { newStep } from './logic.js';
import { linkSteps, placeWords, readPlace } from './places.js';

test.each([
  ['next', '', { value: 'next' }],
  ['ifNo', ' ', { value: '' }],
  ['next', '(Not chosen yet)', { value: '' }],
  ['ifNo', '(not chosen yet)', { value: '' }],
  ['next', 'the  NEXT step', { value: 'next' }],
  ['ifNo', 'The end', { value: 'end' }],
  ['next', 'Step 4', { number: 4 }],
  ['ifNo', ' 4 ', { number: 4 }],
])('R12. "%s" of "%s"', (part, text, read) => {
  expect(readPlace(part, text)).toEqual(read);
});

test('R12. says which words it can be', () => {
  expect(readPlace('next', ' Later ').problem).toBe(
    '"Later" is not somewhere to go. It can be "The next step", "The end" or the number of a step, such as 4.',
  );
  for (const text of ['4.5', '-1', 'Step four', '4. Pack the order']) {
    expect(readPlace('next', text).problem).toBeDefined();
  }
});

test.each([
  ['x'.repeat(60), 'x'.repeat(60)],
  ['x'.repeat(61), `${'x'.repeat(60)}...`],
])(
  'R12. a long text is named by its first 60 characters: %s',
  (text, named) => {
    expect(readPlace('next', text).problem).toContain(
      `"${named}" is not somewhere to go.`,
    );
  },
);

test('what is written is read back', () => {
  const steps = [
    newStep('a', { ifNo: 'c' }),
    newStep('b', { next: 'end' }),
    newStep('c', { next: '' }),
  ];
  const words = (index, part) => placeWords(steps, index, part);
  expect(readPlace('next', words(0, 'next'))).toEqual({ value: 'next' });
  expect(readPlace('ifNo', words(0, 'ifNo'))).toEqual({ number: 3 });
  expect(readPlace('next', words(1, 'next'))).toEqual({ value: 'end' });
  expect(words(2, 'next')).toBe('');
  expect(placeWords(steps, 0, 'ifNo', 'Step ')).toBe('Step 3');
});

const link = (...steps) =>
  linkSteps(
    steps.map(([number, next, ifNo = ''], index) => ({
      id: `s${index}`,
      number,
      next: readPlace('next', next),
      ifNo: readPlace('ifNo', ifNo),
    })),
    'step',
  );

test('a number becomes the step that has it', () => {
  expect(link([10, '30'], [20, ''], [30, 'the end', '10'])).toEqual({
    links: [
      { next: 's2', ifNo: '' },
      { next: 'next', ifNo: '' },
      { next: 'end', ifNo: 's0' },
    ],
  });
});

test('a number that cannot be used is a problem', () => {
  expect(link([1, ''], [2, '3'])).toEqual({
    problem: 'There is no step 3 to go to.',
    index: 1,
  });
  expect(link([1, '2'], [2, ''], [2, ''])).toEqual({
    problem: 'It goes to step 2, but 2 have that number.',
    index: 0,
  });
  expect(link([1, '', '1'])).toEqual({
    problem: 'It goes to itself.',
    index: 0,
  });
  expect(link([1, 'soon']).problem).toContain('"soon"');
});
