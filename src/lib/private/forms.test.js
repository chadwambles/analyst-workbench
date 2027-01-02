import { describe, expect, test } from 'vitest';
import { findForms } from './forms.js';

const ALL = ['email', 'card', 'iban', 'key', 'password'];

// What was found, as [kind, words, isSure].
const found = (text, kinds = ALL) =>
  findForms(text, kinds).map(({ kind, from, to, isSure }) => [
    kind,
    text.slice(from, to),
    isSure,
  ]);
const sureOf = (text, kinds) =>
  found(text, kinds)
    .filter(([, , isSure]) => isSure)
    .map(([kind, words]) => [kind, words]);

// None of these is a real key. Each is put together here, so that a scanner for
// secrets doesn't take this file for a leak.
const GITHUB = 'ghp' + '_EXAMPLE0000EXAMPLE0000EXAMPLE0000';
const ANTHROPIC = 'sk-' + 'ant-api03-EXAMPLE0000EXAMPLE0000';
const AWS = 'AKIA' + 'IOSFODNN7EXAMPLE';
const SLACK = 'xoxb' + '-000000000000-EXAMPLE0000EXAMPLE';
const STRIPE = 'sk_' + 'live_EXAMPLE0000EXAMPLE0000';
const STRIPE_PUBLIC = 'pk_' + 'live_EXAMPLE0000EXAMPLE0000';
const WEB_TOKEN =
  'eyJhbGciOiJIUzI1NiJ9' + '.eyJzdWIiOiJleGFtcGxlIn0.c2lnbmF0dXJlMDAwMA';

describe('R8: an email address', () => {
  test.each([
    ['Write to maria.lopez@acme.com today', 'maria.lopez@acme.com'],
    ['<a href="mailto:jan@werk.nl">Jan</a>', 'jan@werk.nl'],
    ['From: Jan <jan@werk.nl>', 'jan@werk.nl'],
    ['Ask jan@werk.nl.', 'jan@werk.nl'],
    ['Ask Jan (jan@werk.nl) first', 'jan@werk.nl'],
    ['a.b+news@mail.acme.co.uk', 'a.b+news@mail.acme.co.uk'],
    ['JAN_DE-WIT@WERK.NL', 'JAN_DE-WIT@WERK.NL'],
    // Left out by the prompt checker, and not here.
    ['name@example.com', 'name@example.com'],
  ])('%s', (text, words) => {
    expect(found(text)).toEqual([['email', words, true]]);
  });

  test.each([
    ['name at example.com', 'name at example.com'],
    ['Mail jan [at] werk.nl', 'jan [at] werk.nl'],
  ])('%s is almost one', (text, words) => {
    expect(found(text)).toEqual([['email', words, false]]);
  });

  test.each([
    'Thanks to @maria for the review',
    'maria@ is not finished',
    '3 apples @ 2 euro',
    '@media (max-width: 30rem) { color: red }',
    'npm install react@19.2.0',
    'We meet at ten',
  ])('%s is left alone', (text) => {
    expect(found(text)).toEqual([]);
  });
});

// The check digits were worked out apart from this project.
describe('R8: a card number', () => {
  test.each([
    ['4111111111111111', '4111111111111111'],
    ['Pay with 4111 1111 1111 1111 please', '4111 1111 1111 1111'],
    ['5555-5555-5555-4444', '5555-5555-5555-4444'],
    ['amex 3782 822463 10005', '3782 822463 10005'],
    ['Card: 6011111111111117.', '6011111111111117'],
    // The shortest and the longest: 13 and 19 digits.
    ['4222222222222', '4222222222222'],
    ['6304000000000000000', '6304000000000000000'],
  ])('%s', (text, words) => {
    expect(found(text, ['card'])).toEqual([['card', words, true]]);
  });

  test.each([
    ['in groups', '4111 1111 1111 1112', '4111 1111 1111 1112'],
    ['after card', 'card 4111111111111112', '4111111111111112'],
    ['after visa', 'Visa: 4111111111111112', '4111111111111112'],
  ])('a wrong check digit %s is almost one', (_, text, words) => {
    expect(found(text, ['card'])).toEqual([['card', words, false]]);
  });

  test.each([
    ['an order number', 'Order 4111111111111112'],
    ['12 digits, with the right check digit', '411111111117'],
    ['20 digits', '41111111111111111111'],
    ['it starts with 7, with the right check digit', '7111111111111114'],
    ['a time in milliseconds', '1735689600000'],
    ['a year and an amount', 'In 2027 it was 4,111,111 euro'],
  ])('left alone: %s', (_, text) => {
    expect(found(text, ['card'])).toEqual([]);
  });
});

describe('R8: an IBAN', () => {
  test.each([
    ['GB82 WEST 1234 5698 7654 32', 'GB82 WEST 1234 5698 7654 32'],
    ['IBAN: DE89370400440532013000.', 'DE89370400440532013000'],
    ['nl91abna0417164300', 'nl91abna0417164300'],
    // The words after it are no part of it.
    ['Pay NL91 ABNA 0417 1643 00 today', 'NL91 ABNA 0417 1643 00'],
    ['FR1420041010050500013M02606', 'FR1420041010050500013M02606'],
    // The shortest there is, 15 signs.
    ['NO9386011117947', 'NO9386011117947'],
  ])('%s', (text, words) => {
    expect(found(text, ['iban'])).toEqual([['iban', words, true]]);
  });

  test.each([
    ['check number', 'GB82 WEST 1234 5698 7654 33'],
    ['length, 21 and not 22', 'DE8937040044053201300'],
  ])('a wrong %s is almost one', (_, text) => {
    expect(found(text, ['iban'])).toEqual([['iban', text, false]]);
  });

  test.each([
    ['no country', 'ZZ82 WEST 1234 5698 7654 32'],
    ['fewer than 15 signs', 'NL91 ABNA 04'],
    ['an order code', 'Order DE-2024-000123 is late'],
    ['a long word', 'demilitarizations'],
    ['a version', 'Use ES2024 and HTTP2'],
  ])('left alone: %s', (_, text) => {
    expect(found(text, ['iban'])).toEqual([]);
  });
});

describe('R8: a key', () => {
  test.each([
    ['GitHub', `Use ${GITHUB} to log in`, GITHUB],
    ['Anthropic', `ANTHROPIC_API_KEY=${ANTHROPIC}`, ANTHROPIC],
    ['AWS', `id "${AWS}"`, AWS],
    ['Slack', SLACK, SLACK],
    ['Stripe', STRIPE, STRIPE],
    ['a JSON Web Token', WEB_TOKEN, WEB_TOKEN],
    ['after "api key:"', 'api key: q7w8e9r0t1y2u3', 'q7w8e9r0t1y2u3'],
    ['after "secret:"', 'Secret: q7w8e9r0t1y2u3', 'q7w8e9r0t1y2u3'],
    // Exactly 12 signs.
    ['after "token:"', 'token: q7w8e9r0t1y2', 'q7w8e9r0t1y2'],
    [
      'after "Bearer"',
      'Authorization: Bearer q7w8e9r0t1y2u3',
      'q7w8e9r0t1y2u3',
    ],
  ])('%s', (_, text, words) => {
    expect(found(text, ['key'])).toEqual([['key', words, true]]);
  });

  test.each([
    ['a beginning with 4 signs after it', 'ghp' + '_EX4M'],
    ['a key that is made to be public', STRIPE_PUBLIC],
  ])('%s is almost one', (_, text) => {
    expect(found(text, ['key'])).toEqual([['key', text, false]]);
  });

  test.each([
    ['a word with "sk-" in it', 'task-management-software-for-teams-2027'],
    ['another one', 'risk-assessment-template-version-2027'],
    ['the code of a commit', '8d294b0a3c7719f0a1b2c3d4e5f60718293a4b5c'],
    ['a UUID', '550e8400-e29b-41d4-a716-446655440000'],
    ['a key under the mat', 'The key is under the mat'],
    ['bearer of bad news', 'The bearer of unfortunately bad news'],
  ])('left alone: %s', (_, text) => {
    expect(found(text, ['key'])).toEqual([]);
  });

  test.each([
    ['11 signs after "token:"', 'token: q7w8e9r0t1y'],
    ['no digit in it', 'secret: strawberryjam'],
  ])('never sure: %s', (_, text) => {
    expect(sureOf(text, ['key'])).toEqual([]);
  });
});

describe('R8: a password', () => {
  test.each([
    ['password: hunter22', 'hunter22'],
    ['pwd=Winter2027!', 'Winter2027!'],
    ['PASSWORD : Abc12345 and then log in', 'Abc12345'],
    ['passcode: 482913', '482913'],
    ['PIN: 4821', '4821'],
    ['Server=db1;Password=Zomer2026!;User=sa', 'Zomer2026!'],
    ['passphrase: correct horse battery 9', 'correct horse battery 9'],
  ])('%s', (text, words) => {
    expect(found(text, ['password'])).toEqual([['password', words, true]]);
  });

  test('between quotes it goes on up to the closing one', () => {
    const [[kind, words, isSure], ...more] = found(
      'password = "correct horse 9" and then log in',
      ['password'],
    );
    expect([kind, isSure, more]).toEqual(['password', true, []]);
    // With the quotes or without them is not in the spec.
    expect(words.replaceAll('"', '')).toBe('correct horse 9');
  });

  test('after "is" it is almost one', () => {
    expect(found('The password is hunter22', ['password'])).toEqual([
      ['password', 'hunter22', false],
    ]);
  });

  test.each([
    'Please pass the salt',
    'Reset your password within 24 hours',
    'Our password policy has 12 rules',
    'compass: north',
    'bypass=1',
    'password:',
  ])('%s is left alone', (text) => {
    expect(found(text, ['password'])).toEqual([]);
  });
});

describe('all kinds together', () => {
  test('they come in the order of the text, with their place', () => {
    const text = `password: hunter22\njan@werk.nl, NL91 ABNA 0417 1643 00\n${GITHUB}\n4111 1111 1111 1111`;
    expect(sureOf(text)).toEqual([
      ['password', 'hunter22'],
      ['email', 'jan@werk.nl'],
      ['iban', 'NL91 ABNA 0417 1643 00'],
      ['key', GITHUB],
      ['card', '4111 1111 1111 1111'],
    ]);
  });

  test('the same address twice is found twice', () => {
    expect(found('jan@werk.nl and jan@werk.nl')).toHaveLength(2);
  });

  test('emoji and accents in front do not move the place', () => {
    expect(found('🎉 Café: jan@werk.nl')).toEqual([
      ['email', 'jan@werk.nl', true],
    ]);
  });

  test('only the kinds that were asked for', () => {
    const text = 'jan@werk.nl and 4111 1111 1111 1111';
    expect(sureOf(text, ['card'])).toEqual([['card', '4111 1111 1111 1111']]);
    expect(found(text, [])).toEqual([]);
  });

  test.each(['', '   ', '\n\n'])('nothing in %j', (text) => {
    expect(found(text)).toEqual([]);
  });

  // With the same length, a key goes first, then a password, and then the rest.
  test.each([
    ['a key goes before a password', `password: ${GITHUB}`, 'key', GITHUB],
    [
      'a password goes before an address',
      'password: jan@werk.nl',
      'password',
      'jan@werk.nl',
    ],
  ])('%s', (_, text, kind, words) => {
    expect(found(text)).toEqual([[kind, words, true]]);
  });
});

test.each([
  ['a', 'a'],
  ['1', '1'],
  ['@', '@'],
  ['a@', 'a@'],
  ['a.', 'a.'],
  ['4 ', '4 '],
  ['password:', 'password:'],
  ['lines', 'Sales went up in May.\n'],
])('20,000 characters of %s take under a tenth of a second', (_, piece) => {
  const text = piece.repeat(Math.ceil(20000 / piece.length)).slice(0, 20000);
  const times = [1, 2, 3].map(() => {
    const start = performance.now();
    findForms(text, ALL);
    return performance.now() - start;
  });
  expect(Math.min(...times)).toBeLessThan(100);
});
