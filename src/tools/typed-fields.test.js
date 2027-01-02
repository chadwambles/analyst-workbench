import { expect, test } from 'vitest';

// Without autoComplete="off", Chrome and Edge write what is typed in a field to a file of
// their own on the disk, also when the site never saves it.
const files = import.meta.glob(['../**/*.jsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});
const fields = Object.entries(files).flatMap(([file, text]) =>
  [...text.matchAll(/<(?:textarea|input)\b[^]*?\/>/g)]
    .map(([field]) => ({ file, field }))
    .filter(
      ({ field }) =>
        !/readOnly|type="(?:checkbox|radio|file|date|color)"/.test(field),
    ),
);

test('no browser may keep what is typed in a field', () => {
  expect(fields.length).toBeGreaterThan(8);
  const open = fields.filter(
    ({ field }) => !field.includes('autoComplete="off"'),
  );
  expect(open.map(({ file, field }) => `${file}: ${field}`)).toEqual([]);
});
