import { expect, test } from 'vitest';
import {
  backupIn,
  OTHER_BACKUP,
  countFiles,
  hasFiles,
  kindOf,
  toolBackup,
} from './dropped.js';

test('only files from outside the page count', () => {
  expect(hasFiles({ types: ['Files'] })).toBe(true);
  // Firefox names more than one kind for a file.
  expect(hasFiles({ types: ['application/x-moz-file', 'Files'] })).toBe(true);
  // Safari and Linux can give the address of the file with it.
  expect(hasFiles({ types: ['text/uri-list', 'Files'] })).toBe(true);
  for (const types of [
    [],
    ['text/plain'],
    ['text/uri-list', 'text/html'],
    ['text/uri-list', 'text/html', 'Files'],
    ['text/html', 'Files'],
  ]) {
    expect(hasFiles({ types }), types.join()).toBe(false);
  }
});

test('more than one is counted where the browser tells', () => {
  const one = { kind: 'file' };
  expect(countFiles({ items: [one, one] })).toBe(2);
  expect(countFiles({ items: [one, { kind: 'string' }] })).toBe(1);
  // Safari says nothing until the drop.
  expect(countFiles({ items: [] })).toBe(1);
  expect(countFiles({})).toBe(1);
});

test.each([
  ['stories.csv', 'text/csv', 'sheet'],
  // Windows with Excel gives a CSV this kind.
  ['stories.CSV', 'application/vnd.ms-excel', 'sheet'],
  ['a.tsv', '', 'sheet'],
  ['a.txt', 'text/plain', 'sheet'],
  ['stories', 'text/csv', 'sheet'],
  ['stories', '', 'other'],
  ['backup.json', 'application/json', 'maybe backup'],
  ['backup.JSON', '', 'maybe backup'],
  ['photo.png', 'image/png', 'other'],
  ['stories.csv.png', 'image/png', 'other'],
  ['book.xlsx', 'application/vnd.ms-excel', 'other'],
  ['page.html', 'text/html', 'other'],
  ['script.js', 'text/plain', 'other'],
])('%s (%s) is %s', (name, type, kind) => {
  expect(kindOf({ name, type })).toBe(kind);
});

test('a backup is known by what is in it', () => {
  expect(backupIn('{"analystWorkbench":"backup","version":1}')).toBe('all');
  expect(backupIn('{"stories":[],"selectedId":null}')).toBe('tool');
  // One that this tool can't read.
  expect(backupIn('{"stories":[],"selectedId":null}', () => false)).toBe(
    'other',
  );
  expect(backupIn('{"stories":[],"selectedId":null}', () => true)).toBe('tool');
  expect(OTHER_BACKUP).toContain('another tool');
  for (const text of [
    '',
    'x',
    'null',
    '[]',
    '3',
    '{}',
    '{"selectedId":null}',
  ]) {
    expect(backupIn(text), text).toBe(null);
  }
});

test('the message names the button where it is now', () => {
  expect(toolBackup('stories', true)).toContain(
    '"Restore backup" in the menu above your stories.',
  );
  expect(toolBackup('stories', false)).toContain(
    '"Restore backup" on this page.',
  );
});
