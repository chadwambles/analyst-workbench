import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import {
  addPlanned,
  countAdds,
  emptyWork,
  makeBackup,
  planRestore,
  readBackupFile,
} from '../lib/back/backup.js';
import { contentsOf } from '../lib/back/contents.js';
import { itemsIn } from '../lib/back/home.js';
import { isKnown } from '../lib/back/known.js';
import { newId } from '../lib/ids.js';
import { withPages } from './registry.js';
import { hasSaved, loadSaved } from './saved.js';

// Rule R9 in specs/easy-to-come-back.md, for every tool, also those that wait
// and have their pages in previews.
const ids = withPages.map(({ id }) => id);
const sampleOf = (id) =>
  JSON.parse(readFileSync(new URL(`./${id}/sample.json`, import.meta.url)));

test('every tool describes its saved work', () => {
  expect(ids.filter((id) => !hasSaved(id))).toEqual([]);
});

test.each(ids)('%s goes into the backup and comes back', async (id) => {
  const saved = await loadSaved(id);
  const data = saved.complete(sampleOf(id));
  const tool = (stored) => [{ id, name: id, saved, stored }];
  const { backup, things } = makeBackup(tool({ status: 'ok', data }), [], 'x');
  expect(things).toBeGreaterThan(3);

  const file = readBackupFile(JSON.stringify(backup));
  const [plan] = planRestore(file.backup, tool({ status: 'empty' }), []).plans;
  expect(plan).toMatchObject({ here: 0, changed: 0, broken: [] });
  const back = addPlanned(saved, plan, newId, new Date().toISOString());
  expect(saved.isSaved(back)).toBe(true);
  const contents = (work) => work[saved.key].map(contentsOf);
  expect(contents(back)).toEqual(contents(data));
  const times = (work) => work[saved.key].map(({ updatedAt }) => updatedAt);
  expect(times(back)).toEqual(times(data));

  // Every part has a value in one of the samples, so none can be missing from parts.
  expect(data[saved.key].every((item) => isKnown(item, saved.parts))).toBe(
    true,
  );

  // Once more adds nothing, and leaves what was here as it was.
  const again = planRestore(
    file.backup,
    tool({ status: 'ok', data: back }),
    [],
  );
  expect(countAdds(again)).toBe(0);
  const own = { ...emptyWork(saved), [saved.key]: [back[saved.key][0]] };
  const [rest] = planRestore(
    file.backup,
    tool({ status: 'ok', data: own }),
    [],
  ).plans;
  const both = addPlanned(saved, rest, newId, 'now');
  expect(both[saved.key][0]).toEqual(own[saved.key][0]);
  expect(both[saved.key]).toHaveLength(data[saved.key].length);
});

test.each(ids)('%s shows its work under "Your work"', async (id) => {
  const { key } = await loadSaved(id);
  const data = sampleOf(id);
  const shown = itemsIn(data).map(({ title }) => title);
  expect(shown).toEqual(data[key].map(({ title }) => title));
  expect(shown.length).toBeGreaterThan(3);
});
