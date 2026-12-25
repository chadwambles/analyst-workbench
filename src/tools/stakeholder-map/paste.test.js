import { expect, test } from 'vitest';
import { createMap, newPerson } from './logic.js';
import { addSeveral } from './paste.js';

const map = { ...createMap('m1', ''), people: [newPerson('p0')] };
const add = (text, to = map) => {
  let id = 0;
  return addSeveral(to, text, () => `new-${(id += 1)}`);
};

test('R5. a plain list gives people with only a name', () => {
  const after = add('Night shift\n\n  Head of finance  \n');
  expect(after.map.people).toEqual([
    map.people[0],
    newPerson('new-1', { name: 'Night shift' }),
    newPerson('new-2', { name: 'Head of finance' }),
  ]);
  expect(after.ids).toEqual(['new-1', 'new-2']);
  expect(after.message).toBe('Added 2 people.');
  expect(add('One').message).toBe('Added 1 person.');
});

test('R5. spreadsheet cells go in the order on screen', () => {
  const line =
    'Night shift\thigh\tLow\tThey\tAsk\tCan\u2019t tell yet\t"Two\nlines"';
  expect(add(line).map.people[1]).toEqual(
    newPerson('new-1', {
      name: 'Night shift',
      influence: 'high',
      interest: 'low',
      belief: 'They',
      test: 'Ask',
      result: 'unclear',
      found: 'Two lines',
    }),
  );
});

test('R5. a cell can be empty, also the name', () => {
  expect(add('\tHigh').map.people[1]).toMatchObject({
    name: '',
    influence: 'high',
    interest: '',
  });
  expect(add('(No name yet)	High').map.people[1].name).toBe('');
});

test('R5. one line that cannot be used names the line and adds nothing', () => {
  expect(add('One\tHigh\nTwo\tMedium')).toEqual({
    problem:
      'Line 2: "Medium" is not an influence. It can be High or Low. Nothing was added.',
  });
  expect(add(`One\nTwo\nx${'x'.repeat(120)}`).problem).toBe(
    'Line 3: The name is 121 characters. The limit is 120. Nothing was added.',
  );
  expect(add(`One\t\t\t${'x'.repeat(241)}`).problem).toBe(
    'Line 1: The belief is 241 characters. The limit is 240. Nothing was added.',
  );
  expect(add('a\t\t\t\t\t\t\textra').problem).toBe(
    'Line 1: There are more than 7 cells. Nothing was added.',
  );
  expect(add(' \n ').problem).toBe('There is nothing to add yet.');
});

test('R5. there are 200 people at most', () => {
  const lines = (count) => Array(count).fill('Someone').join('\n');
  expect(add(lines(199)).map.people).toHaveLength(200);
  expect(add(lines(200)).problem).toBe(
    'That would make 201 people. The limit is 200. Nothing was added.',
  );
});

test('R5. each text can be as long as its limit', () => {
  const name = 'x'.repeat(120);
  const belief = 'y'.repeat(240);
  expect(add(`${name}\t\t\t${belief}`).map.people[1]).toEqual(
    newPerson('new-1', { name, belief }),
  );
});

test('R5. the words for no name mean that only in a name', () => {
  const [, person] = add(' (No name yet) \t\t\t(no name yet)').map.people;
  expect(person).toMatchObject({ name: '', belief: '(no name yet)' });
});
