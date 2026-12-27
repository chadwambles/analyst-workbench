import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What a twelfth breaker found.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
const maskedWith = (heading, hidden, cell) =>
  maskText(
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n,${inCsv(cell)}\n,cash\n`,
    [{ name: heading, use: 'mask', word: 'Zz' }, 'Other'],
  );
const textsOf = (...args) =>
  maskedWith(...args).matches.map(({ text }) => text);

describe('a login with digits next to a name', () => {
  test.each([
    ['Tessa Drummond (tdrum4)', 'tdrum4'],
    ['Drummond, Tessa (HF4471)', 'HF4471'],
    ['Neil Garrick - ngar02', 'ngar02'],
    ['Tess Dunmore: tdun8', 'tdun8'],
    ['CORP\\lquil3 Lea Quill', 'lquil3'],
    ['QX1857 Lea Quill', 'QX1857'],
  ])('%s', (hidden, login) => {
    for (const heading of ['Employee', 'Assigned to']) {
      expect(textsOf(heading, hidden, login)).toEqual([login]);
      expect(textsOf(heading, hidden, `Closed by ${login}`)).toEqual([login]);
    }
  });

  test('an extension is no login', () => {
    expect(textsOf('Employee', 'Tessa Drummond x204', 'call x204')).toEqual([]);
  });
});

test.each([
  ['NL91 ABNA 0417 1643 00', '0417164300'],
  ['NL91 ABNA 0417 1643 00', 'Overboeking naar 0417164300'],
  ['GB11 LOYD 3096 3412 3456 78', '30963412345678'],
  ['GB11 LOYD 3096 3412 3456 78', 'LOYD30963412345678'],
  ['IE29 AIBK 9311 5212 3456 78', '93115212345678'],
])('the whole account number of %s in "%s"', (hidden, cell) => {
  expect(textsOf('IBAN', hidden, cell)).toHaveLength(1);
});

test.each([
  ['Jean-Luc Moreau', 'jlmoreau'],
  ['Per-Erik Lindholm', 'pelindholm'],
  ['Mary-Beth Tolliver', 'mbtolliver'],
  ['Moreau, Jean-Luc', 'jl.moreau'],
])('the username of %s: %s', (hidden, login) => {
  expect(textsOf('Employee', hidden, login)).toEqual([login]);
});

test.each([
  'Creator',
  'Requested for',
  'Custom field (Request participants)',
  'Beguenstigter/Zahlungspflichtiger',
  'Auftraggeber',
  'Kontoinhaber',
  'ptnt guarantor',
  'rndrng prvdr',
])('"%s" holds names', (heading) => {
  expect(maskedWith(heading, 'Ngozi Okonkwo', 'x').found[heading]).toBe('name');
});

test('"policy idnumber" holds IDs', () => {
  expect(maskedWith('policy idnumber', 'x', 'y').found['policy idnumber']).toBe(
    'id',
  );
});

test('a word in a web address is no value that is in a heading', () => {
  const { problem } = maskedWith(
    'Attachment',
    '20/May/26 3:25 AM;omcallister;image-20260312-091422.png;https://jira.example.com/secure/attachment/84575/image.png',
    'cash',
  );
  expect(problem).toBeUndefined();
});
