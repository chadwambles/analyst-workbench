import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { orderOf } from './order.js';

// An idea of these: [basis, harm, text]. The text is their name.
const ideaOf = (...all) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  assumptions: all.map(([basis, harm, assumption], index) =>
    newRow(sheet, 'assumptions', `a${index + 1}`, { basis, harm, assumption }),
  ),
});
const order = (...all) =>
  orderOf(ideaOf(...all)).map(({ row, need }) => [row.assumption, need]);

describe('R9: what to test first', () => {
  test('AC-16: the example of the spec', () => {
    // 3 x 3 = 9, 3 x 1 = 3 and 2 x 2 = 4.
    const idea = ideaOf(
      ['guess', 'stop', 'Drivers check the app before a shift'],
      ['seen', 'stop', 'Drivers have a phone that runs the app'],
      ['told', 'change', 'Planners stop calling'],
    );
    const [check, phone, planners] = idea.assumptions;
    expect(orderOf(idea)).toEqual([
      { row: check, need: 'first' },
      { row: planners, need: 'later' },
      { row: phone, need: 'seen' },
    ]);
  });

  test('AC-17: by points, and with the same points the worse one first', () => {
    expect(
      order(
        ['seen', 'small', '1 x 1 = 1'],
        ['told', 'small', '1 x 2 = 2'],
        ['seen', 'change', '2 x 1 = 2'],
        ['guess', 'small', '1 x 3 = 3'],
        ['seen', 'stop', '3 x 1 = 3'],
        ['told', 'change', '2 x 2 = 4'],
        ['guess', 'change', '2 x 3 = 6'],
        ['told', 'stop', '3 x 2 = 6'],
        ['guess', 'stop', '3 x 3 = 9'],
      ),
    ).toEqual([
      ['3 x 3 = 9', 'first'],
      ['3 x 2 = 6', 'later'],
      ['2 x 3 = 6', 'later'],
      ['2 x 2 = 4', 'later'],
      ['3 x 1 = 3', 'seen'],
      ['1 x 3 = 3', 'small'],
      ['2 x 1 = 2', 'seen'],
      ['1 x 2 = 2', 'small'],
      // Both reasons fit, so it is the first.
      ['1 x 1 = 1', 'seen'],
    ]);
  });

  test('AC-17: two that are the same stay in the order of the table', () => {
    expect(
      order(
        ['told', 'change', 'Low'],
        ['guess', 'change', 'Same'],
        ['guess', 'change', 'Same too'],
      ),
    ).toEqual([
      ['Same', 'first'],
      ['Same too', 'later'],
      ['Low', 'later'],
    ]);
  });

  test('AC-18: what you saw, or where not much happens, needs no test', () => {
    expect(
      order(['guess', 'small', 'Small'], ['seen', 'stop', 'Seen']),
    ).toEqual([
      ['Seen', 'seen'],
      ['Small', 'small'],
    ]);
  });

  test('without a text or one of the choices it does not take part', () => {
    expect(
      order(
        ['guess', 'stop', ''],
        ['guess', 'stop', '   '],
        ['', 'stop', 'No basis'],
        ['guess', '', 'No harm'],
        ['told', 'change', 'Complete'],
      ),
    ).toEqual([['Complete', 'first']]);
    expect(order()).toEqual([]);
    expect(order(['', '', 'Nothing chosen'])).toEqual([]);
  });

  test('the idea itself keeps its order', () => {
    const idea = ideaOf(['seen', 'small', 'One'], ['guess', 'stop', 'Two']);
    const before = structuredClone(idea);
    orderOf(idea);
    expect(idea).toEqual(before);
  });
});
