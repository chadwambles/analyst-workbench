// What is in an export, before the first one. R13 in specs/workbook-checker.md.
import { listed } from './say.js';

const MOST_NAMES = 12;
const namesOf = ({ sheets, findings }) => [
  ...new Set(
    [...sheets.split('\n'), ...findings.map(({ sheet }) => sheet)].filter(
      Boolean,
    ),
  ),
];
const hasLink = ({ kind, detail }) =>
  kind === 'link' || /\[.+\.xl\w+\]/i.test(detail);
const valuesIn = ({ findings }) =>
  findings.filter(({ value }) => value !== '').length;
const sayValues = (count) =>
  count === 0
    ? 'It has no values of cells.'
    : `It also has ${count === 1 ? 'the value of 1 cell' : `the values of ${count} cells`}.`;

export function tellItem(item) {
  const names = namesOf(item);
  if (item.file.trim() === '' && names.length === 0) return null;
  const shown =
    names.length > MOST_NAMES
      ? [...names.slice(0, MOST_NAMES), `${names.length - MOST_NAMES} more`]
      : names;
  const sheets =
    names.length > 0 &&
    `of ${names.length === 1 ? '1 sheet' : `${names.length} sheets`}: ${listed(shown)}`;
  const name = item.file.trim() && 'the name of the file';
  const first = name
    ? [name, sheets].filter(Boolean).join(' and ')
    : `the names ${sheets}`;
  return [
    `This has ${first}.`,
    item.findings.length > 0 &&
      `It also has the cells and the formulas that were found${item.findings.some(hasLink) ? ', with the names of files they link to' : ''}.`,
    sayValues(valuesIn(item)),
  ]
    .filter(Boolean)
    .join(' ');
}
export function tellAll(items) {
  if (items.length === 1) return tellItem(items[0]);
  if (items.every((item) => tellItem(item) === null)) return null;
  const count = items.reduce((sum, item) => sum + valuesIn(item), 0);
  const names = [...new Set(items.flatMap(namesOf))];
  const sheets =
    names.length > 0
      ? ` The sheet${names.length === 1 ? ' is' : 's are'} ${listed(names.length > MOST_NAMES ? [...names.slice(0, MOST_NAMES), `${names.length - MOST_NAMES} more`] : names)}.`
      : '';
  return `This has ${items.length} workbooks, with the names of their files and sheets, and the cells and the formulas that were found.${sheets} ${sayValues(count)}`;
}
