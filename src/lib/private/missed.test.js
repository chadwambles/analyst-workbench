import { expect, test } from 'vitest';
import { findForms } from './forms.js';

// What the mutation tests of milestone 82 brought to light.
const found = (text) =>
  findForms(text).map(({ kind, from, to, isSure }) => [
    kind,
    text.slice(from, to),
    isSure,
  ]);

test('an IPv6 address without a digit is suggested', () => {
  expect(found('It is at dead::beef now')).toEqual([
    ['ip', 'dead::beef', false],
  ]);
  expect(found('It is at fe80::abcd now')).toEqual([
    ['ip', 'fe80::abcd', true],
  ]);
  for (const text of ['Fee:: 20 euro', 'a ::bad sign', 'std::vector'])
    expect(found(text)).toEqual([]);
});

test('an IBAN with too many signs is suggested', () => {
  const long = `NL91${'4'.repeat(32)}`;
  expect(found(`Pay to ${long} today`)).toEqual([['iban', long, false]]);
});
