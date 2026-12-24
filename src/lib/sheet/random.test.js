import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { always, flat, readBack, trimmed } from '../../tools/random/work.js';
import { toCsv } from '../export.js';
import { fromCsv, fromText, readBackup } from './in.js';
import { csvColumns, csvRows, toBackup, toMarkdown } from './out.js';
import { randomItem, withRowNumbers } from './random.js';
import { notes, plans } from './testSheet.js';
import { copyItem, isSavedWork } from './work.js';

describe.each([
  ['plans', plans],
  ['notes', notes],
])('%s', (name, sheet) => {
  const item = randomItem(sheet);
  const dataOf = (items) => ({ [sheet.key]: items, selectedId: null });
  const kept = (items) =>
    trimmed(items.map((one) => withRowNumbers(sheet, one)));

  test('random work is work that can be saved, copied and kept', async () => {
    await always(item, (items) => {
      const own = dataOf(items.map((one, i) => ({ ...one, id: `i${i}` })));
      expect(isSavedWork(sheet, own)).toBe(true);
      expect(readBackup(sheet, toBackup(own))).toEqual(own);
      let number = 0;
      const copy = copyItem(sheet, items[0], () => `n${(number += 1)}`, '');
      expect(isSavedWork(sheet, dataOf([copy]))).toBe(true);
      expect(kept([{ ...copy, title: items[0].title }])).toEqual(
        kept([items[0]]),
      );
    });
  });

  test('a CSV comes back with nothing lost', async () => {
    await always(item, (items) => {
      const csv = toCsv(csvColumns(sheet), csvRows(sheet, dataOf(items)));
      const read = readBack(fromCsv(sheet, csv));
      expect(read.problem ?? kept(read)).toEqual(kept(items));
    });
  });

  test('Markdown comes back with nothing lost, also every space', async () => {
    await always(item, (own) => {
      const items = own.map(flat);
      const text = items.map((one) => toMarkdown(sheet, one)).join('\n');
      const read = readBack(fromText(sheet, text));
      expect(read.problem ?? kept(read)).toEqual(kept(items));
    });
  });

  test('any text at all can be read without an error', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (text) => {
        fromCsv(sheet, `${sheet.column}\n${text}`);
        fromText(sheet, `## x\n\n| ${text}`);
        fromText(sheet, text);
      }),
    );
  });
});
