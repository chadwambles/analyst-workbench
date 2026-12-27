import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A test result for the tests of this folder and of e2e, Ready apart from what is
// given: 480 of 4,000 people with the old version, and 560 of 4,000 with the new
// one. numbers: [name or parts]. With two or more, the first is the main one. With
// one, "Main number" stays on "No". The ids are n1, n2.
export const resultOf = (fields = {}, numbers = ['Paid for an order']) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Mine',
  changed: 'The pay button is at the top.',
  old: '4,000',
  new: '4,000',
  planned: '8,000',
  looked: 'no',
  picked: 'before',
  ...fields,
  numbers: numbers.map((number, index) =>
    newRow(sheet, 'numbers', `n${index + 1}`, {
      what: 'Paid for an order',
      oldCount: '480',
      newCount: '560',
      main: index === 0 && numbers.length > 1 ? 'yes' : 'no',
      ...(typeof number === 'string' ? { what: number } : number),
    }),
  ),
});

// The test result under "Exports" in the spec.
export const PAY = resultOf(
  {
    title: 'Pay button at the top',
    changed: 'The pay button is at the top of the cart too',
    matters: '1',
  },
  [
    'Paid for an order',
    { what: 'Asked for help', oldCount: '92', newCount: '88', good: 'fewer' },
  ],
);
export const PAY_TEXT = `## Pay button at the top

- **What you changed:** The pay button is at the top of the cart too
- **People with the old version:** 4,000
- **People with the new version:** 4,000
- **Planned for the new version:** 50
- **Smallest difference that matters:** 1
- **People you planned:** 8,000
- **Did anyone look before the end:** Nobody looked
- **When you picked the main number:** Before the test

| What people did | Old version | New version | Better is | Main number | Old percent | New percent | Difference | From | To |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Paid for an order | 480 | 560 | More people | Yes | 12 | 14 | 2 | 0.5 | 3.5 |
| Asked for help | 92 | 88 | Fewer people | No | 2.3 | 2.2 | -0.1 | -0.8 | 0.6 |
`;
export const HEADER =
  'test result,what you changed,people with the old version,people with the new version,planned for the new version,smallest difference that matters,people you planned,did anyone look before the end,when you picked the main number,why the group sizes are fine,why so few people is fine,why the end is fine,why picking it later is fine,row,what people did,old version,new version,better is,main number,old percent,new percent,difference,from,to,missing,test result number';
