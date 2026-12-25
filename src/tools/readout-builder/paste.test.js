import { expect, test } from 'vitest';
import { FACT_LIMIT, newFact } from './logic.js';
import { addSeveral } from './paste.js';
import { readoutOf } from './testReadouts.js';

const add = (text, facts = []) => {
  let number = 0;
  return addSeveral(readoutOf({ facts }), text, () => `n${(number += 1)}`);
};

test('five cells give all of a fact, and one gives its words', () => {
  const { readout, ids, message } = add(
    'A\tproblem\tTeam only\tfor S\tfor T\r\n\r\n- B\r\n',
    [newFact('old')],
  );
  expect(readout.facts).toEqual([
    newFact('old'),
    {
      id: 'n1',
      text: 'A',
      kind: 'problem',
      goesTo: 'team',
      sponsor: 'for S',
      team: 'for T',
    },
    newFact('n2', { text: 'B' }),
  ]);
  expect(ids).toEqual(['n1', 'n2']);
  expect(message).toBe('Added 2 facts.');
});

test('cells that are missing at the end are empty', () => {
  const [fact] = add('A\tGoing well\tsponsor').readout.facts;
  expect(fact).toMatchObject({ goesTo: 'sponsor', sponsor: '', team: '' });
});

test.each([
  ['A\nB\tRisk', /^Line 2: "Risk" is not a kind\. .* Nothing was added\.$/],
  ['\nA\t\tEveryone', /^Line 2: "Everyone" is not who gets it\./],
  ['A\t\t\t\t\tmore', /^Line 1: There are more than 5 cells\./],
  ['x'.repeat(241), /^Line 1: The fact is 241 characters\. The limit is 240\./],
  [`A\t\t\t\t${'x'.repeat(241)}`, /What it means for the team/],
  [' \n', /^There is nothing to add yet\.$/],
])('%# is refused as a whole', (text, problem) => {
  const result = add(text);
  expect(result.problem).toMatch(problem);
  expect(result.readout).toBeUndefined();
});

test('no more than 30 facts', () => {
  const full = Array.from({ length: FACT_LIMIT - 1 }, (_, i) =>
    newFact(`${i}`),
  );
  expect(add('A', full).readout.facts).toHaveLength(FACT_LIMIT);
  expect(add('A\nB', full).problem).toBe(
    'That would make 31 facts. The limit is 30. Nothing was added.',
  );
});

test('a line break in a cell is a space, and spaces around it go', () => {
  const [fact] = add('" One  \n  two "\tGoing well\t\t"a\nb"').readout.facts;
  expect(fact).toMatchObject({ text: 'One two', sponsor: 'a b' });
});

test('words for nothing are read as nothing', () => {
  const { readout, message } = add(' (No words yet) \tproblem');
  expect(readout.facts).toEqual([newFact('n1', { kind: 'problem' })]);
  expect(message).toBe('Added 1 fact.');
});

test('a fact can be as long as its limit', () => {
  const text = 'x'.repeat(240);
  expect(add(text).readout.facts[0].text).toBe(text);
});
