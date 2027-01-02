// Reads files and pasted text back into a tool. Nothing here knows about any
// one tool: each passes in its own columns and words.

import { RISKY_REFERENCE } from './export.js';

export const FILE_LIMIT = 1024 * 1024;

// The text in a file. Some versions of Excel save accents in the older
// Windows format, and some save UTF-16.
export function decodeText(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function splitCsv(text, separator) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    row.push(cell);
    cell = '';
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"' && cell === '') quoted = true;
    else if (char === separator) endCell();
    else if (char === '\n') endRow();
    else cell += char;
  }
  if (cell !== '' || row.length > 0) endRow();
  return rows;
}

// Word processors and AI agents write a curly apostrophe.
const plain = (text) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'");
const isText = (text) => text.trim() !== '';

// Takes off the apostrophe that toCsv puts in front of a possible formula, and
// of a reference that a spreadsheet would change.
const GUARDED_REFERENCE = new RegExp(`^'(?='*${RISKY_REFERENCE})`, 'i');
const withoutGuard = (text, isReference) =>
  text.replace(isReference ? GUARDED_REFERENCE : /^'(?='*[=+\-@\t])/, '');

// columns: the names to look for, in any order and letter case.
// references: the ones that toCsv was given as isReference.
// Returns { status: 'ok', rows: [{ number, values }], unused }, where number is
// the row as a spreadsheet counts it, with isTooLong if it has text past the
// last column, such as after a comma without quotes. unused has the names of the columns
// that were not looked for. unnamed: whether there is text under a column with
// no name. Or { status: 'missing', missing: [names] }.
export function readTable(text, { columns, required, references = [] }) {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const readings = [',', ';', '\t'].map((separator) => {
    const [header = [], ...rows] = splitCsv(lines, separator);
    const names = header.map(plain);
    const places = columns.map((name) => [name, names.indexOf(plain(name))]);
    const unused = header.filter(
      (name, index) =>
        name.trim() !== '' && !places.some(([, place]) => place === index),
    );
    return {
      rows,
      width: header.findLastIndex((name) => name.trim() !== '') + 1,
      places: places.filter(([, place]) => place !== -1),
      unused: unused.map((name) => name.trim()),
      blanks: header.flatMap((name, place) => (isText(name) ? [] : [place])),
    };
  });
  // The separator that finds the most columns is the one the file uses.
  const best = readings.reduce((a, b) =>
    b.places.length > a.places.length ? b : a,
  );
  const found = best.places.map(([name]) => name);
  const missing = required.filter((name) => !found.includes(name));
  if (missing.length > 0) return { status: 'missing', missing };

  const rows = best.rows
    .map((cells, index) => ({
      number: index + 2,
      ...(cells.slice(best.width).some(isText) && { isTooLong: true }),
      values: Object.fromEntries(
        best.places.map(([name, place]) => [
          name,
          withoutGuard(cells[place] ?? '', references.includes(name)),
        ]),
      ),
    }))
    .filter(
      ({ isTooLong, values }) =>
        isTooLong || Object.values(values).some(isText),
    );
  const unnamed = best.rows.some((cells) =>
    best.blanks.some((place) => isText(cells[place] ?? '')),
  );
  return { status: 'ok', rows, unused: best.unused, unnamed };
}

// Why a row from readTable cannot be used, in words, or null.
export const rowProblem = ({ number, isTooLong }) =>
  isTooLong
    ? `Row ${number} has text after its last column. Put quotes around a text with a comma in it.`
    : null;

// Puts the rows of one item together. Rows with the same number belong
// together wherever they are. Rows without one join the row before when all
// the shared columns match. Spaces around a text make no difference, so
// a row then gets the text of the first one.
export function groupRows(rows, { numberColumn, sharedColumns }) {
  const isSame = (a, b) => a?.trim() === b?.trim();
  const groups = [];
  const byNumber = new Map();
  let open = null;
  for (const row of rows) {
    const number = plain(row.values[numberColumn] ?? '');
    let group;
    if (number) {
      group = byNumber.get(number);
    } else if (
      open &&
      sharedColumns.every((name) =>
        isSame(open[0].values[name], row.values[name]),
      )
    ) {
      group = open;
    }
    if (group) {
      const [{ values: first }] = group;
      const values = { ...row.values };
      for (const name of sharedColumns) {
        if (isSame(first[name], values[name])) values[name] = first[name];
      }
      group.push({ ...row, values });
    } else {
      group = [row];
      groups.push(group);
      if (number) byNumber.set(number, group);
    }
    open = number ? null : group;
  }
  return groups;
}

// The first text that is over its limit, in words, or null.
// parts: [{ name, text, limit }]
export function lengthProblem(parts) {
  const long = parts.find(({ text, limit }) => text.length > limit);
  return long
    ? `${long.name} is ${long.text.length} characters. The limit is ${long.limit}.`
    : null;
}

// The rows and cells of a copied table or a plain list, as [{ line, cells }].
// Excel puts quotes around a cell with a line break in it. Other quotes are
// text.
export function readCells(text) {
  const all = text.replace(/\r\n?/g, '\n');
  const rows = [{ line: 1, cells: [] }];
  const quoted = /"((?:[^"]|"")*)"(?=[\t\n]|$)/y;
  const bare = /[^\t\n]*/y;
  let at = 0;
  let line = 1;
  for (;;) {
    quoted.lastIndex = at;
    bare.lastIndex = at;
    const match = all[at] === '"' ? quoted.exec(all) : null;
    const isCell = match && /[\t\n]|""/.test(match[1]);
    const raw = isCell ? match[0] : bare.exec(all)[0];
    rows.at(-1).cells.push(isCell ? match[1].replaceAll('""', '"') : raw);
    line += raw.split('\n').length - 1;
    at += raw.length;
    if (at >= all.length) return rows;
    if (all[at] === '\n') {
      line += 1;
      rows.push({ line, cells: [] });
    }
    at += 1;
  }
}

// The cells of a pasted row, without the mark in front of a line in a list, or the
// box of a task in Markdown. Word puts a tab after it.
export function withoutMark(cells) {
  const isMark =
    cells.length > 1 && /^\s*[-*\u2022\u2013\u00b7]\s*$/.test(cells[0]);
  const [first, ...others] = isMark ? cells.slice(1) : cells;
  return [
    first.replace(/^\s*[-*\u2022\u2013]\s+(?:\[[ xX]?\]\s+)?/, ''),
    ...others,
  ];
}

export const isHeading = (line) => /^\s{0,3}#{1,6}\s/.test(line);
export const isFence = (line) => /^\s*(```|~~~)/.test(line);

// AI agents put the work in a code block, with other text around it.
export function insideCodeBlocks(lines) {
  const inside = [];
  const outside = [];
  let open = false;
  for (const line of lines) {
    if (isFence(line)) open = !open;
    else (open ? inside : outside).push(line);
  }
  return inside.some(isHeading)
    ? { lines: inside, leftOut: outside.some(isText) }
    : { lines: lines.filter((line) => !isFence(line)), leftOut: false };
}

// Returns { sections: [{ heading, paragraphs, points }], leftOut }. A section
// starts at each heading. leftOut is true when there was text outside them.
// The text still has its Markdown marks. toPlainText takes them off.
// pointForm: what a point looks like, with its text as the first group.
// joinLines: whether a line belongs to the one above, when nothing is between them.
export function readMarkdown(
  text,
  { pointForm = /^\s*[-*+]\s+(.*)$/, joinLines = true } = {},
) {
  const read = insideCodeBlocks(text.replace(/\r\n?/g, '\n').split('\n'));
  const sections = [];
  let { leftOut } = read;
  let blocks = null; // The list that the last line went into.
  const join = (line) => {
    blocks[blocks.length - 1] += ` ${line.trim()}`;
  };
  for (const line of read.lines) {
    const section = sections.at(-1);
    if (!joinLines) blocks = null;
    const point = line.match(pointForm);
    if (isHeading(line)) {
      const heading = line.replace(/^\s*#+\s+/, '').trim();
      sections.push({ heading, paragraphs: [], points: [] });
      blocks = null;
    } else if (!isText(line)) blocks = null;
    else if (!section) leftOut = true;
    else if (point) {
      blocks = section.points;
      blocks.push(point[1].trim());
    } else if (blocks) join(line);
    else {
      blocks = section.paragraphs;
      blocks.push(line.trim());
    }
  }
  return { sections, leftOut };
}

// Undoes toMarkdownText.
export const toPlainText = (text) =>
  text.trim().replace(/\\([!-/:-@[-`{-~])/g, '$1');
