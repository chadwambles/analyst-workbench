// The links in words, for people who don't read diagrams. Rule R10.
import { linksOf, plain } from './tables.js';

function byWords({ column, toColumn }) {
  const name = column.name.trim();
  const isSame = toColumn === '' || plain(toColumn) === plain(name);
  return isSame ? `through ${name}` : `matching ${name} to ${toColumn}`;
}

function inWords(link) {
  const { from, to, kind } = link;
  const by = byWords(link);
  if (plain(from) === plain(to)) {
    return `Each row in ${from} can point to another row in ${from}, ${by}.`;
  }
  if (kind === 'both') {
    return `A row in ${from} can have many rows in ${to}, ${by}. A row in ${to} can have many rows in ${from}.`;
  }
  const start = `Each row in ${from} has one row in ${to}, ${by}. A row in ${to}`;
  return kind === 'one'
    ? `${start} has one row in ${from} at most.`
    : `${start} can have many rows in ${from}.`;
}

export const linksInWords = (diagram) => linksOf(diagram).map(inWords);

export const linksText = (diagram) =>
  `## ${diagram.title}\n\n${linksInWords(diagram)
    .map((line) => `- ${line}`)
    .join('\n')}\n`;
