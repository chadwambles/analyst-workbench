import { describe, expect, test } from 'vitest';
import { valuesIn } from './values.js';

// The places of each part in the text, one after the other.
const findParts = (text, parts) => {
  let last = 0;
  return parts.map(([kind, part, more = {}]) => {
    const from = text.indexOf(part, last);
    expect(from).toBeGreaterThanOrEqual(0);
    last = from + part.length;
    return { kind, from, to: last, isSure: true, why: '', ...more };
  });
};
const valuesOf = (text, parts) => valuesIn(text, findParts(text, parts));

describe('R10: each value once', () => {
  test('nothing found gives nothing', () => {
    expect(valuesIn('', [])).toEqual([]);
    expect(valuesIn('Hello', [])).toEqual([]);
  });

  test('with every place, in the order of the text', () => {
    const values = valuesOf('b@example.com a@example.com b@example.com', [
      ['email', 'b@example.com'],
      ['email', 'a@example.com'],
      ['email', 'b@example.com'],
    ]);
    expect(values).toMatchObject([
      {
        kind: 'email',
        text: 'b@example.com',
        places: [
          { from: 0, to: 13 },
          { from: 28, to: 41 },
        ],
      },
      { kind: 'email', text: 'a@example.com', places: [{ from: 14, to: 27 }] },
    ]);
    expect(values[0].key).not.toBe(values[1].key);
  });

  test('keeps whether it is sure, why, and its own kind', () => {
    const why = 'Looks like a card number, but the check digit is wrong.';
    const values = valuesOf('4111 1111 1111 1112 for Harbor', [
      ['card', '4111 1111 1111 1112', { isSure: false, why }],
      ['own', 'Harbor', { ownKind: 'project' }],
    ]);
    expect(values).toMatchObject([
      { kind: 'card', isSure: false, why },
      { kind: 'own', ownKind: 'project', isSure: true },
    ]);
  });
});

describe('R11: two ways of writing one value', () => {
  test.each([
    ['card', '4111 1111 1111 1111', '4111111111111111'],
    ['iban', 'NL91 ABNA 0417 1643 00', 'nl91abna0417164300'],
    ['phone', '+44 20 7946 0958', '+442079460958'],
    ['email', 'Maria@Example.com', 'maria@example.com'],
    ['name', 'Maria Lopez', 'MARIA LOPEZ'],
  ])('a value of the kind %s is one', (kind, first, second) => {
    const values = valuesOf(`${first} and ${second}`, [
      [kind, first],
      [kind, second],
    ]);
    expect(values).toHaveLength(1);
    expect(values[0].text).toBe(first);
    expect(values[0].places).toHaveLength(2);
  });

  test.each([
    ['key', 'abcdefghij12', 'ABCDEFGHIJ12'],
    ['password', 'hunter2', 'Hunter2'],
    ['link', 'https://example.com/?token=a', 'https://example.com/?token=A'],
  ])('capital letters make another %s', (kind, first, second) => {
    const values = valuesOf(`${first} and ${second}`, [
      [kind, first],
      [kind, second],
    ]);
    expect(values.map(({ text }) => text)).toEqual([first, second]);
    expect(values[0].key).not.toBe(values[1].key);
  });

  test('the key stays the same in another text', () => {
    const parts = [['email', 'a@example.com']];
    const [first] = valuesOf('a@example.com', parts);
    const [second] = valuesOf('Mail a@example.com', parts);
    expect(second.key).toBe(first.key);
  });
});
