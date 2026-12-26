// R13 and R14 in specs/csv-masker.md: the two files. result: from mask.js.
import { toCsv } from '../../lib/export.js';

export const maskedCsv = ({ headings, rows }) =>
  toCsv(
    headings.map((label, key) => ({ key, label })),
    rows,
  );

// Who is who. Never saved, and only for the visitor.
export const linksCsv = ({ links }) =>
  toCsv(
    [
      { key: 'madeUp', label: 'made-up value' },
      { key: 'real', label: 'real value' },
    ],
    links,
  );
