import { describe, expect, test } from 'vitest';
import { formatDay } from './day.js';
import { explanationOf, explanationText } from './logic.js';
import { holeOf, linesWords } from './shown.js';
import { itemOf } from './testItem.js';

describe('small words', () => {
  test('lines', () => {
    expect(linesWords({ from: 3, to: 3 })).toBe('Line 3');
    expect(linesWords({ from: 3, to: 5 })).toBe('Lines 3 to 5');
  });

  test('what a part that is not explained quotes', () => {
    const steps = explanationOf(
      itemOf('SELECT id\nFROM orders\nWHERE data ~ `a`\n  OR b'),
    ).statements[0].steps.map(holeOf);
    expect(steps).toContain(undefined);
    expect(steps.filter(Boolean)).toEqual(['WHERE data ~ `a`']);
    expect(holeOf({ text: 'Start with orders.' })).toBe(undefined);
    expect(holeOf({ text: "I can't explain this part: `a\nb`" })).toBe('a\nb');
    expect(holeOf({ text: "So I can't explain this part: `a`" })).toBe(
      undefined,
    );
  });

  test('a day that does not exist has no words', () => {
    expect(formatDay(2027, 1, 31)).toBe('January 31, 2027');
    expect(formatDay(2028, 2, 29)).toBe('February 29, 2028');
    expect(formatDay(2027, 2, 29)).toBe(null);
    expect(formatDay(2027, 13, 1)).toBe(null);
    expect(formatDay(2027, 4, 0)).toBe(null);
  });
});

describe('R9: the explanation as text', () => {
  const textOf = (sql) => explanationText(itemOf(sql));

  test('a sentence, a row, the steps and what is easy to miss', () => {
    expect(textOf("SELECT id FROM orders WHERE status = 'paid'")).toBe(
      `The id of orders where status is paid.

One row is an order.

Step by step:
1. Start with orders.
2. Keep only the rows where status is paid.
3. Show id.

Easy to miss:
- If a row has no status, it is left out.`,
    );
  });

  test('steps inside a step stand further to the right', () => {
    expect(
      textOf(
        'WITH a AS (SELECT id FROM (SELECT id FROM orders) b) SELECT id FROM a',
      ),
    ).toContain(
      `1. First make "a" with a query of its own.
   1. Start with the result of a query of its own, called b.
      1. Start with orders.
      2. Show id.
   2. Show id.
2. Start with a.
3. Show id.`,
    );
  });

  test('statements have a number, and nothing is said about what is not there', () => {
    expect(textOf('DELETE FROM carts;\nSELECT NOW()')).toBe(
      `Statement 1

This deletes every row of carts.

Delete every row of carts.

Step by step:
1. Delete every row of carts.

Statement 2

The now.

There is one row.

Step by step:
1. Show now.`,
    );
  });

  test('why there is no sentence is said once', () => {
    const text = textOf('SELECT id FROM orders GROUP BY CUBE (id)');
    expect(text.split("A part I can't read could change this.")).toHaveLength(
      2,
    );
  });
});
