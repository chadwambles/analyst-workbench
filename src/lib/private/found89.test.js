// What the privacy check of milestone 89 found: values that the rules passed over without
// a word. R8 in specs/safe-to-paste.md.
import { describe, expect, test } from 'vitest';
import { findForms } from './forms.js';

const seen = (text) =>
  findForms(text).map(({ kind, from, to }) => [kind, text.slice(from, to)]);

describe('an email address with its accents as signs of their own', () => {
  test.each([
    'rene\u0301.fabre@brambleford.example',
    'rene\u0301@brambleford.example',
    'kim@bramble\u0301ford.example',
  ])('%s', (address) => {
    expect(seen(`Ask ${address} today`)).toEqual([['email', address]]);
  });
});

describe('the second address of a range', () => {
  test.each(['-', '\u2013', ' - '])('with %j', (dash) => {
    expect(seen(`Block 192.0.2.1${dash}192.0.2.9 now`)).toEqual([
      ['ip', '192.0.2.1'],
      ['ip', '192.0.2.9'],
    ]);
  });
  test('but not of versions, or after a number that is no address', () => {
    expect(seen('version 1.2.3.4-1.2.3.9')).toEqual([]);
    expect(seen('build 7-1.2.3.9 is out')).toEqual([]);
  });
});

describe('a card number', () => {
  const card = (between) => ['4111', '1111', '1111', '1111'].join(between);
  test.each(
    [
      0x034f, 0x061c, 0x17b4, 0x180b, 0x180e, 0x2065, 0x206a, 0x206f, 0xfe00,
      0xfe0f, 0xfff9, 0xe0041, 0xe0100,
    ].map((code) => [code.toString(16), String.fromCodePoint(code)]),
  )('with the unseen sign %s in it', (_, sign) => {
    const text = card(` ${sign}`);
    expect(seen(`Card ${text} on file`)).toEqual([['card', text]]);
  });
  test.each(['\u1680', '\u205f'])('with the space %j', (space) => {
    expect(seen(`Card ${card(space)} on file`)).toEqual([
      ['card', card(space)],
    ]);
  });
  test.each(['\u2014', '\u2015', '\ufe58', '\u05be'])(
    'with the dash %j',
    (dash) => {
      expect(seen(`Card ${card(dash)} on file`)).toEqual([
        ['card', card(dash)],
      ]);
    },
  );
  test.each(
    Object.entries({
      Arabic: 0x0660,
      Persian: 0x06f0,
      Hindi: 0x0966,
      Bengali: 0x09e6,
      Gujarati: 0x0ae6,
      Tamil: 0x0be6,
      Thai: 0x0e50,
      Burmese: 0x1040,
      Khmer: 0x17e0,
      wide: 0xff10,
    }),
  )('in %s digits', (_, zero) => {
    const text = card(' ').replace(/\d/g, (digit) =>
      String.fromCharCode(zero + Number(digit)),
    );
    expect(seen(`Card ${text} on file`)).toEqual([['card', text]]);
  });
});

test('a long dash between words joins nothing', () => {
  expect(seen('Thanks\u2014kim@brambleford.example')).toEqual([
    ['email', 'kim@brambleford.example'],
  ]);
});

test('a quote with a backslash in front does not end a password', () => {
  expect(seen('password="hun\\"ter77"')).toEqual([['password', 'hun\\"ter77']]);
  expect(seen('password="Plum-77\\"')).toEqual([['password', 'Plum-77\\']]);
});

// What the reviewer of those repairs found.
describe('what was found before is still found', () => {
  const kindsIn = (text) => seen(text).map(([, words]) => words);
  test('an address at the very start of a text', () => {
    expect(kindsIn('192.0.2.1 is down')).toEqual(['192.0.2.1']);
    expect(kindsIn('192.0.2.1-192.0.2.9 are down')).toEqual([
      '192.0.2.1',
      '192.0.2.9',
    ]);
  });
  test.each([',', ' ', '\n', '/'])(
    'an address after a version and %j',
    (sign) => {
      expect(kindsIn(`firmware 10.4.2.1${sign}192.0.2.7 is up`)).toEqual([
        '192.0.2.7',
      ]);
    },
  );
  test.each(
    ['\u2014', '\u2015', '\ufe58'].flatMap((dash) => [
      [dash, '202-555-0100', '202-555-0199'],
      [dash, '123-45-6789', '123-45-6780'],
      [dash, '192.0.2.1', '192.0.2.9'],
    ]),
  )('a long dash %j between %s and %s', (dash, one, other) => {
    expect(kindsIn(`Call ${one}${dash}${other} now`)).toEqual([one, other]);
  });
  test('a long dash after a number', () => {
    expect(kindsIn('Open 9 to 5\u2014202-555-0123')).toEqual(['202-555-0123']);
    expect(kindsIn('Server 3\u2014192.0.2.1')).toEqual(['192.0.2.1']);
  });
});

test('the second address of a range is as sure as the first', () => {
  const sure = (text) => findForms(text).map(({ isSure }) => isSure);
  expect(sure('oracle 19.3.0.0-19.21.0.0')).toEqual([false, false]);
  expect(sure('node at 192.0.2.1-192.0.2.9')).toEqual([true, true]);
});

test.each([
  'rene\u0301 at brambleford.example',
  'rene\u0301[at]brambleford.example',
  'kim at bramble\u0301ford.example',
])('a spoken address with an accent of its own: %s', (address) => {
  expect(seen(`Mail ${address} today`)).toEqual([['email', address]]);
});

test('a quote with a backslash in front does not end a key', () => {
  expect(seen('secret="hun\\"ter77plum"')).toEqual([
    ['key', 'hun\\"ter77plum'],
  ]);
});

test('two backslashes are a sign of their own, and the quote after them ends it', () => {
  expect(seen('"password": "Plum77\\\\", "user": "ines"')).toEqual([
    ['password', 'Plum77\\\\'],
  ]);
});

test('a Hebrew dash in front is no part of an address', () => {
  expect(seen('\u05dc\u05be\u200ekim@brambleford.example')).toEqual([
    ['email', 'kim@brambleford.example'],
  ]);
});
