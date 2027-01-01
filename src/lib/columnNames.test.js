import { describe, expect, test } from 'vitest';
import { hasNoHeadings, looksLikeData, namesOf } from './columnNames.js';

test.each([
  ['maria@example.com', true],
  ['(555) 010-0199', true],
  ['+1 555 010 0199', true],
  ['2027-05-03', true],
  ['5/3/2027', true],
  ['email', false],
  ['@home', false],
  ['2027', false],
  ['Q1 2027', false],
  ['total (USD)', false],
  ['1.5', false],
  ['', false],
])('%s as a heading looks like data: %s', (heading, isData) => {
  expect(looksLikeData({ headings: ['city', heading] })).toBe(isData);
});

test('a line break in a heading is a space', () => {
  expect(namesOf({ headings: ['Order \r\n ID', ' Order ID '] })).toEqual([
    'Order ID',
    'Order ID (2)',
  ]);
});

// Found by the privacy check of milestone 79: these were saved as headings, without a
// question.
describe('a first row with something of a person or an order in it', () => {
  const asks = (...columns) =>
    hasNoHeadings({ columns, rows: [columns.map(() => 'x')] });
  test.each([
    'QX-7741-B',
    'call 555-0142',
    '555-0142 ext 7',
    'EUR 8841.37',
    'March 4th, 1981',
    '4th of March 1981',
    'GB00 TEST 1234 5678',
    '12 Tangerine Walrus Lane',
    'Anna 06 12 34 56 78',
    'call 612 345 678',
    'born 04/03/1981',
    'Anna 1981-03-04',
  ])('%s is no heading', (text) => {
    expect(asks('Name', text)).toBe(true);
  });
  test('neither is a title above the headings', () => {
    const rows = [
      ['ID', 'Name'],
      ['7', 'Anna'],
    ];
    expect(
      hasNoHeadings({ columns: ['Letter for Anna', 'Column B'], rows }),
    ).toBe(true);
    expect(
      hasNoHeadings({ columns: ['Letter for Anna', 'Column 2'], rows }),
    ).toBe(true);
  });
  test('one empty heading is no title', () => {
    const rows = [['7', 'x']];
    expect(hasNoHeadings({ columns: ['Product ID', 'Column B'], rows })).toBe(
      false,
    );
  });
  test.each([
    'Sales 2026',
    'Sales 2026 to 2027',
    'FY2026',
    'Sales_2026',
    '2026Q1',
    'Jan2026',
    '31-60 days',
    '121-180 days',
    'Age 18-24',
    'Decile 10 top 50',
    'Q1 2027',
    'March 2027',
    'Address 1',
    'Top 100',
    '12 month total',
    'First 30 days',
    'Street',
    'Column B',
  ])('%s is a heading', (text) => {
    expect(asks('Name', text)).toBe(false);
  });
});
