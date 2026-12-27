import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { isKnown } from '../../lib/back/known.js';
import { inPreviews, tools } from '../registry.js';
import { loadSaved } from '../saved.js';
import { always, flat, readBack, tidy, trimmed, words } from './work.js';

const files = import.meta.glob('./*.work.js', { eager: true });
const all = Object.entries(files).map(([path, work]) => [
  path.slice(2, -'.work.js'.length),
  work,
]);

test('every tool that is ready has random work', () => {
  expect(all.map(([id]) => id).sort()).toEqual(
    tools
      .filter((tool) => tool.available || inPreviews.includes(tool))
      .map(({ id }) => id)
      .sort(),
  );
});

describe.each(all)('%s', (id, tool) => {
  test('the random work is work the tool can hold', async () => {
    await always(tool.item, (items) => {
      const own = items.map((one, index) => ({ ...one, id: `item-${index}` }));
      expect(tool.isSavedWork({ [tool.key]: own, selectedId: null })).toBe(
        true,
      );
    });
  });

  test('the backup knows every part of it', async () => {
    const { key, parts } = await loadSaved(id);
    expect(key).toBe(tool.key);
    await always(tool.item, (items) => {
      expect(items.every((one) => isKnown(one, parts))).toBe(true);
    });
  });

  test('a CSV comes back with nothing lost', async () => {
    await always(tool.item, (items) => {
      const csv = toCsv(tool.columns, tool.csvRows({ [tool.key]: items }));
      const kept = tool.keepsSpaces ? words : trimmed;
      expect(kept(readBack(tool.fromCsv(csv)))).toEqual(
        kept(items.map(tool.keptInCsv ?? ((one) => one))),
      );
    });
  });

  test('copied Markdown comes back with nothing lost', async () => {
    const { forText = (one) => one } = tool;
    await always(tool.item, (own) => {
      const items = own.map(forText);
      const text = items.map(tool.toMarkdown).join('\n');
      expect(tidy(readBack(tool.fromText(text)))).toEqual(
        tidy(items.map(tool.keptInText ?? ((one) => one))),
      );
    });
  });

  // The other two write a run of spaces as one.
  test.skipIf(tool.keepsSpaces)('Markdown keeps every space', async () => {
    await always(tool.item, (own) => {
      const items = own.map(flat);
      const text = items.map(tool.toMarkdown).join('\n');
      expect(trimmed(readBack(tool.fromText(text)))).toEqual(
        trimmed(items.map(tool.keptInText ?? ((one) => one))),
      );
    });
  });

  test('a status, and what to do next, can always be worked out', async () => {
    await always(tool.item, (items) => {
      for (const one of items) {
        expect(typeof tool.status(one)).toBe('string');
        tool.nextStep(one);
      }
    });
  });
});

test('a rule that is broken fails, with the seed that repeats it', async () => {
  const short = always(fc.string(), ([one]) =>
    expect(one.length).toBeLessThan(3),
  );
  await expect(short).rejects.toThrow(/seed: -?\d+/);
});
