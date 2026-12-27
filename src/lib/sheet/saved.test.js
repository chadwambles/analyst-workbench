import { expect, test } from 'vitest';
import sample from '../../tools/risk-log/sample.json';
import { sheet } from '../../tools/risk-log/logic.js';
import { savedSheet } from './saved.js';

test('a sheet describes its saved work', () => {
  const saved = savedSheet(sheet);
  expect(saved).toMatchObject({ key: 'logs', item: 'log' });
  expect(saved.items).toBe(sheet.items);
  expect(saved.isSaved(saved.complete(sample))).toBe(true);
  expect(saved.isSaved({ logs: 1 })).toBe(false);
  const all = saved.add(
    saved.complete(sample),
    [sample.logs[0]],
    () => 'new',
    'now',
  );
  expect(all.logs).toHaveLength(sample.logs.length + 1);
  expect(all.logs.at(-1)).toMatchObject({ id: 'new', updatedAt: 'now' });
});
