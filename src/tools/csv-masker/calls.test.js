import { describe, expect, test } from 'vitest';
import { kindOf } from './look.js';
import { maskText } from './testPlan.js';

// A call log often has its phone numbers as plain digits, under headings that say
// nothing by themselves.

const CALLS = ['2125550142', '204', '13125550187', '', '204'];

describe('phone numbers as plain digits in a call log', () => {
  test.each(['From', 'To', 'from_number', 'To no.', 'Call from'])(
    '"%s" looks like phone numbers',
    (heading) => {
      expect(kindOf(heading, CALLS)).toBe('phone');
    },
  );

  test.each([
    ['a number from Denmark', '4520270503'],
    ['a number from Egypt', '201001234567'],
    ['with a plus in front', '+4520270503'],
    ['with zeros in front', '00442079460018'],
  ])('%s', (_, number) => {
    expect(kindOf('From', [number, '204'])).toBe('phone');
  });

  test.each([
    'Anonymous',
    'unknown',
    'Private number',
    'Withheld',
    'N/A',
    '-',
    'null',
    '*97',
    'Voicemail',
  ])('a cell without a number: %s', (word) => {
    expect(kindOf('From', ['2125550142', word, word])).toBe('phone');
  });

  test('numbers that a program saved with ".0" behind them', () => {
    expect(kindOf('From', ['2125550142.0', '', '204.0'])).toBe('phone');
    const { matches } = maskText('From,Other\n2125550142.0,2125550142\n', [
      { name: 'From', use: 'mask', word: '' },
      'Other',
    ]);
    expect(matches.map(({ text }) => text)).toEqual(['2125550142']);
  });

  test('the copy has made-up phone numbers', () => {
    const { rows } = maskText('From,Other\n2125550142,cash\n', [
      { name: 'From', use: 'mask', word: '' },
      'Other',
    ]);
    expect(rows).toEqual([['Phone 1', 'cash']]);
  });

  test('the numbers become made-up phone numbers, and are found elsewhere', () => {
    const { matches } = maskText(
      'From,To\n2125550142,204\n204,2125550142\n13125550187,(312) 555-0187\n',
      [{ name: 'From', use: 'mask', word: '' }, 'To'],
    );
    expect(matches.map(({ text }) => text)).toEqual(
      expect.arrayContaining(['2125550142', '(312) 555-0187']),
    );
    for (const { text, canAnswer } of matches) {
      if (text.length > 5) expect([text, canAnswer]).toEqual([text, false]);
    }
  });
});

describe('other things under "From" and "To" stay what they were', () => {
  test.each([
    ['prices', ['100', '250', '500']],
    ['years', ['2024', '2025', '2026']],
    ['dates', ['2027-05-03', '2027-05-10', '2027-06-01']],
    ['dates without dashes', ['20270503', '20270510', '20270601']],
    ['a date with a time', ['202705031015', '202705101430', '202706010900']],
    ['a date with seconds', ['20270503101500', '20270510143000']],
    ['seconds since 1970', ['1809339300', '1809949800', '1811840400']],
    [
      'milliseconds since 1970',
      ['1809339300001', '1809949800001', '1811840400001'],
    ],
    ['dates with only the hour', ['2027050310', '2027051009']],
    ['a date with the time 24:00', ['202705032400', '202705102400']],
    ['the day first', ['030520271015', '100520271430']],
    ['the month first', ['052320271015', '063020271430']],
    ['a date without an end', ['20270503101500', '99991231235959']],
    ['a price band without an end', ['250000', '1000000', '9999999999']],
    ['one long number among dates', ['20270503', '20270510', '2125550142']],
    ['UK numbers that lost their zero', ['1632960018', '1632960019']],
    ['cities', ['Boston', 'Denver', 'Austin']],
    ['short numbers', ['204', '118', '3301']],
  ])('%s', (_, values) => {
    expect(kindOf('From', values)).toBe('');
    expect(kindOf('To', values)).toBe('');
  });

  test.each(['Units sold', 'From store', 'Total to pay', 'Valid from'])(
    'plain digits under "%s"',
    (heading) => {
      expect(kindOf(heading, ['2125550142', '3125550187'])).toBe('');
    },
  );

  test.each(['Source', 'Destination', 'src'])(
    'a location code under "%s"',
    (heading) => {
      expect(kindOf(heading, ['4012345000009', '4012345000016'])).toBe('');
    },
  );

  test('a column with names is a column with names', () => {
    const numbers = ['2125550142', '2125550187', '3125550188', '3125550189'];
    expect(
      kindOf('From', [...numbers, 'Mary Okonkwo mobile', 'John Banda mobile']),
    ).toBe('name');
  });

  test('a login between the numbers is still read for names', () => {
    const { matches } = maskText(
      'From,Notes\n2125550142,cash\n2125550187,cash\n3125550188,cash\njane_whitcombe,Whitcombe called back\n',
      [{ name: 'From', use: 'mask', word: 'Zz' }, 'Notes'],
    );
    expect(matches.map(({ text }) => text)).toContain('Whitcombe');
  });

  test('typed text between the numbers is text', () => {
    const text = 'Front desk called about the broken door';
    expect(kindOf('From', ['2125550142', '2125550187', text])).toBe('text');
  });

  test('a price next to a hidden price band can be answered', () => {
    const { matches } = maskText(
      'To,Price\n250000,5\n1000000,1000000\n9999999999,7\n',
      [{ name: 'To', use: 'mask', word: 'Zz' }, 'Price'],
    );
    expect(matches.filter(({ canAnswer }) => canAnswer === false)).toEqual([]);
  });

  test('email addresses under "From" are email addresses', () => {
    expect(kindOf('From', ['mary@example.com', '2125550142'])).toBe('email');
  });
});
