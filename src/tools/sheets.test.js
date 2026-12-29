import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { textFor } from '../../scripts/variants.js';
import { fromText } from '../lib/sheet/in.js';
import { isReady, isSavedWork } from '../lib/sheet/work.js';

// Holds for every tool that works with src/lib/sheet: its samples show each
// status, and the example in its skill can be imported.
const logic = import.meta.glob('./*/logic.js', { eager: true });
const samples = import.meta.glob('./*/sample.json', {
  eager: true,
  import: 'default',
});
// Those of a tool that has more of them in previews.
const more = import.meta.glob('./*/samples.previews.js', {
  eager: true,
  import: 'default',
});
const all = Object.entries(logic)
  .filter(([, { sheet }]) => sheet)
  .map(([path, { sheet, STATUS }]) => ({
    id: path.split('/')[1],
    sheet,
    STATUS,
    sample:
      more[path.replace('logic.js', 'samples.previews.js')] ??
      samples[path.replace('logic.js', 'sample.json')],
  }));

test('there are tools of this kind', () => {
  expect(all.length).toBeGreaterThan(0);
});

test.each(all)(
  '$id has samples in every status',
  ({ sheet, STATUS, sample }) => {
    expect(isSavedWork(sheet, sample)).toBe(true);
    const statuses = sample[sheet.key].map(sheet.status);
    // The first one is open when the page is, so it shows a finished one.
    expect(statuses[0]).toBe(sheet.ready);
    expect(new Set(statuses)).toEqual(new Set(Object.values(STATUS)));
  },
);

test.each(all)(
  '$id has a skill with an example that is ready',
  ({ id, sheet }) => {
    const skill = textFor(
      readFileSync(new URL(`./${id}/SKILL.md`, import.meta.url), 'utf8'),
      false,
    );
    // A block with code in it has a longer fence.
    const [, , example] = skill.match(/(`{3,})\n(## [\s\S]*?)\1/);
    const { found, notes = [] } = fromText(sheet, example);
    // The SQL translator has one for each direction.
    expect(found).toHaveLength(id === 'sql-translator' ? 2 : 1);
    expect(notes).toEqual([]);
    for (const { value } of found) {
      expect(isReady(sheet, sheet.status(value))).toBe(true);
    }
  },
);
