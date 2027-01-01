// Cuts a formula into its smallest pieces: texts, numbers, names, references and
// signs, each with its place. Rule R8 in specs/formula-explainer.md.

const ERRORS =
  /#(?:N\/A|DIV\/0!|REF!|VALUE!|NAME\?|NUM!|NULL!|SPILL!|CALC!|GETTING_DATA|FIELD!|BLOCKED!|CONNECT!|BUSY!|UNKNOWN!|EXTERNAL!|PYTHON!|TIMEOUT!|ERROR!)/iy;
const SPACE = /[\s\u00a0]+/y;
const TEXT = /"(?:[^"]|"")*"(?!")/y;
// The name of a sheet in front of a reference, with the file it is in. In quotes when
// it has a space or another odd sign.
const SHEET =
  /(?:'((?:[^']|'')+)'|((?:\[[^[\]]+\])?[\p{L}_][\p{L}\p{M}\p{N}_.]*(?::[\p{L}_][\p{L}\p{M}\p{N}_.]*)?|\[[^[\]]+\]))!/uy;
const LETTERS = '\\$?[A-Za-z]{1,3}';
const NUMBERS = '\\$?[1-9]\\d{0,6}';
const END = '(?![\\p{L}\\p{M}\\p{N}_.($!\\[])';
// A1.:.A9 leaves out the empty rows at the start and the end, in Microsoft 365.
const TO = '\\.?:\\.?';
const REFS = [
  [
    'cells',
    new RegExp(`${LETTERS}${NUMBERS}${TO}${LETTERS}${NUMBERS}${END}`, 'uy'),
  ],
  ['open', new RegExp(`${LETTERS}${NUMBERS}:${LETTERS}${END}`, 'uy')],
  ['open', new RegExp(`${LETTERS}${NUMBERS}:${NUMBERS}${END}`, 'uy')],
  ['columns', new RegExp(`${LETTERS}${TO}${LETTERS}${END}`, 'uy')],
  ['rows', new RegExp(`${NUMBERS}${TO}${NUMBERS}${END}`, 'uy')],
  ['cell', new RegExp(`${LETTERS}${NUMBERS}${END}`, 'uy')],
];
const NAME = /[\p{L}_\\][\p{L}\p{M}\p{N}_.?\\]*/uy;
// Between braces "\" is the sign between two columns.
const NAME_IN_LIST = /[\p{L}_][\p{L}\p{M}\p{N}_.?]*/uy;
const SIGNS = /<>|<=|>=|[-+*/^&=<>%@:,;()[\]{}\\]/y;
// What a file writes in front of a name.
const IN_FRONT = /^(?:_xlfn\.|_xlws\.|_xlpm\.|_xludf\.)+/i;

const columnNumber = (letters) =>
  [...letters.toUpperCase()].reduce(
    (sum, one) => sum * 26 + one.charCodeAt(0) - 64,
    0,
  );
const LAST = { excel: [16384, 1048576], sheets: [18278, 10000000] };

function endOf(text) {
  const [, columnSign, letters, rowSign, digits] = text.match(
    /^(\$?)([A-Za-z]*)(\$?)(\d*)$/,
  );
  // In "$2:$2" the sign belongs to the row.
  const isRow = !letters;
  return {
    column: letters ? columnNumber(letters) : null,
    row: digits ? Number(digits) : null,
    columnFixed: !isRow && columnSign === '$',
    rowFixed: isRow ? columnSign === '$' : rowSign === '$',
  };
}

function referenceAt(match, text, at, program) {
  for (const [kind, pattern] of REFS) {
    const found = match(pattern, at);
    if (!found) continue;
    const isTrimmed = found[0].includes('.');
    const [first, second = first] = found[0].replaceAll('.', '').split(':');
    const [start, end] = [endOf(first), endOf(second)];
    const [lastColumn, lastRow] = LAST[program];
    if (
      [start, end].some(
        ({ column, row }) => column > lastColumn || row > lastRow,
      )
    )
      continue;
    return {
      kind: kind === 'cells' ? 'range' : kind,
      start,
      end,
      length: found[0].length,
      ...(isTrimmed && { isTrimmed }),
    };
  }
  return null;
}

// "[Sales.xlsx]May" or "C:\Files\[Sales.xlsx]May", as the file and the sheet.
function sheetOf(quoted, plain) {
  const all = quoted?.replaceAll("''", "'") ?? plain;
  const [, folder = '', file, sheet] = all.match(/^(.*?)\[([^\]]+)\](.*)$/) ?? [
    null,
    '',
    null,
    all,
  ];
  return { file: file && folder + file, sheet: sheet || null };
}

// What is inside the brackets of a table: [Amount], [@Amount], [[#Totals],[Amount]],
// [@[Unit price]] or [#All]. An apostrophe takes the meaning away from the next sign.
function insideTable(text) {
  let rest = text.trim();
  const thisRow = rest.startsWith('@');
  if (thisRow) rest = rest.slice(1).trim();
  const plain = (part) => part.replace(/'(.)/gs, '$1').trim();
  // "'#" is a # in the name of a column, and "#" alone is a part such as #Totals.
  const isItem = (part) => part.trim().startsWith('#');
  const parts = rest.startsWith('[')
    ? [...rest.matchAll(/\[((?:'.|[^\]'])*)\]/gs)].map(([, part]) => part)
    : rest
      ? [rest]
      : [];
  const items = parts.filter(isItem).map(plain);
  return {
    columns: parts.filter((part) => !isItem(part)).map(plain),
    items,
    thisRow: thisRow || items.some((item) => /^#this row$/i.test(item)),
  };
}

// The place behind the bracket that closes the one at "at", or -1.
function closedAt(text, at) {
  let open = 0;
  for (let index = at; index < text.length; index += 1) {
    const sign = text[index];
    if (sign === "'") index += 1;
    else if (sign === '[') open += 1;
    else if (sign === ']') {
      open -= 1;
      if (open === 0) return index + 1;
    }
  }
  return -1;
}

// { pieces } or { problem }. Each piece has type, from, to and what it is. "gap" says
// that there is a space in front of it.
export function cut(text, start, stop, program) {
  const pieces = [];
  const match = (pattern, at) => {
    pattern.lastIndex = at;
    const found = pattern.exec(text);
    return found && at + found[0].length <= stop ? found : null;
  };
  let gap = false;
  let braces = 0;
  let at = start;
  const add = (type, length, more) => {
    pieces.push({ type, from: at, to: at + length, gap, ...more });
    at += length;
    gap = false;
  };

  while (at < stop) {
    const space = match(SPACE, at);
    if (space) {
      gap = true;
      at += space[0].length;
      continue;
    }
    const sign = text[at];
    if (sign === '"') {
      const found = match(TEXT, at);
      if (!found) return { problem: { kind: 'open', at, sign } };
      add('text', found[0].length, {
        value: found[0].slice(1, -1).replaceAll('""', '"'),
      });
      continue;
    }
    const front = match(SHEET, at);
    if (front) {
      const behind = at + front[0].length;
      const where = sheetOf(front[1], front[2]);
      const error = match(ERRORS, behind);
      if (error) {
        add('error', front[0].length + error[0].length, {
          value: error[0].toUpperCase(),
        });
        continue;
      }
      const found = referenceAt(match, text, behind, program);
      if (found) {
        const { length, ...reference } = found;
        const spills =
          reference.kind === 'cell' && text[behind + length] === '#';
        add('ref', front[0].length + length + Number(spills), {
          ...reference,
          ...where,
          ...(spills && { kind: 'spill' }),
        });
        continue;
      }
      const name = match(NAME, behind);
      const bracket = name && behind + name[0].length;
      if (name && text[bracket] === '[' && bracket < stop) {
        const end = closedAt(text.slice(0, stop), bracket);
        if (end < 0)
          return { problem: { kind: 'open', at: bracket, sign: '[' } };
        add('table', end - at, {
          table: name[0],
          ...insideTable(text.slice(bracket + 1, end - 1)),
          ...where,
        });
        continue;
      }
      if (name) {
        add('name', front[0].length + name[0].length, {
          name: name[0],
          ...where,
        });
        continue;
      }
      return { problem: { kind: 'missing', at: behind - 1, sign: '!' } };
    }
    if (sign === "'") {
      return {
        problem: text.slice(at + 1, stop).includes("'")
          ? { kind: 'odd', at, sign }
          : { kind: 'open', at, sign },
      };
    }
    const error = match(ERRORS, at);
    if (error) {
      // #REF!A1 is what stays when a sheet was deleted.
      const behind = at + error[0].length;
      const lost =
        /^#REF!$/i.test(error[0]) && referenceAt(match, text, behind, program);
      add('error', error[0].length + (lost ? lost.length : 0), {
        value: error[0].toUpperCase(),
      });
      continue;
    }
    const reference = referenceAt(match, text, at, program);
    if (reference) {
      const { length, ...found } = reference;
      const spills = found.kind === 'cell' && text[at + length] === '#';
      add('ref', length + Number(spills), {
        ...found,
        sheet: null,
        file: null,
        ...(spills && { kind: 'spill' }),
      });
      continue;
    }
    const number = match(/(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y, at);
    if (number) {
      add('number', number[0].length, { value: Number(number[0]) });
      continue;
    }
    const name = match(braces > 0 ? NAME_IN_LIST : NAME, at);
    // "\" is also the sign between two columns in braces.
    if (name && name[0] !== '\\' && !/^\\\d/.test(name[0])) {
      const written = name[0];
      const behind = at + written.length;
      if (text[behind] === '[' && behind < stop) {
        const end = closedAt(text.slice(0, stop), behind);
        if (end < 0)
          return { problem: { kind: 'open', at: behind, sign: '[' } };
        add('table', end - at, {
          table: written,
          ...insideTable(text.slice(behind + 1, end - 1)),
        });
        continue;
      }
      add('name', written.length, {
        name: written.replace(IN_FRONT, ''),
        sheet: null,
        file: null,
      });
      continue;
    }
    if (sign === '[') {
      const end = closedAt(text.slice(0, stop), at);
      if (end < 0) return { problem: { kind: 'open', at, sign } };
      add('table', end - at, {
        table: '',
        ...insideTable(text.slice(at + 1, end - 1)),
      });
      continue;
    }
    const found = match(SIGNS, at);
    if (!found) {
      return {
        problem: {
          kind: 'odd',
          at,
          sign: String.fromCodePoint(text.codePointAt(at)),
        },
      };
    }
    if (found[0] === '{') braces += 1;
    if (found[0] === '}') braces -= 1;
    add('sign', found[0].length, { sign: found[0] });
  }
  return { pieces };
}
