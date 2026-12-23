// The rules from specs/traceability-matrix.md. Nothing here changes the work
// it is given. Functions that edit return a new copy.

import { toCells, toMarkdownText } from '../../lib/export.js';

export const TITLE_LIMIT = 80;
export const UNTITLED = 'Untitled matrix';

// The most characters each field takes.
export const LIMITS = { reference: 20, text: 240, links: 240, leftOut: 240 };

// The three lists, in the order they are shown. list: where the matrix keeps
// them. letter: what their references start with. extra: their last field. one and many: what
// they are called.
export const KINDS = {
  requirement: {
    list: 'requirements',
    letter: 'R',
    extra: 'leftOut',
    one: 'requirement',
    many: 'requirements',
  },
  story: {
    list: 'stories',
    letter: 'S',
    extra: 'links',
    one: 'story',
    many: 'stories',
  },
  test: {
    list: 'tests',
    letter: 'T',
    extra: 'links',
    one: 'test',
    many: 'tests',
  },
};
const KIND_NAMES = Object.keys(KINDS);

// R1. In order. The first one that fits wins.
export const STATUS = {
  noRequirements: 'No requirements yet',
  noText: 'Finish the rows',
  brokenLink: 'Fix a link',
  notCovered: 'Requirement not covered',
  noRequirement: 'Story with no requirement',
  noTest: 'Story with no test',
  checksNothing: 'Test that checks nothing',
  ready: 'Ready',
};
const PROBLEMS = Object.keys(STATUS).slice(1, -1);

// The whole tool's data: { matrices, selectedId }.
export const EMPTY = { matrices: [], selectedId: null };

export const CSV_COLUMNS = [
  'matrix',
  'kind',
  'reference',
  'text',
  'links to',
  'left out because',
  'gap',
  'matrix number',
].map((key) => ({
  key,
  label: key,
  isReference: key === 'reference' || key === 'links to',
}));

const isFilled = (text) => text.trim() !== '';
const plain = (text) => text.trim().toLowerCase();

export function createMatrix(id, now) {
  return {
    id,
    title: UNTITLED,
    requirements: [],
    stories: [],
    tests: [],
    updatedAt: now,
  };
}

const cutTitle = (text) => text.trim().slice(0, TITLE_LIMIT).trim();

// R2. Clearing the title brings the first one back.
export const renameMatrix = (matrix, text) => ({
  ...matrix,
  title: cutTitle(text) || UNTITLED,
});

// R2. New matrices go on top and are selected.
export function addMatrix(data, matrix) {
  return { matrices: [matrix, ...data.matrices], selectedId: matrix.id };
}

export function selectMatrix(data, id) {
  return data.matrices.some((matrix) => matrix.id === id)
    ? { ...data, selectedId: id }
    : data;
}

// change takes the matrix and returns the new one.
export function updateMatrix(data, id, change, now) {
  return {
    ...data,
    matrices: data.matrices.map((matrix) =>
      matrix.id === id ? { ...change(matrix), updatedAt: now } : matrix,
    ),
  };
}

// Every row as { kind, row }: requirements, then stories, then tests.
export const allRows = (matrix) =>
  KIND_NAMES.flatMap((kind) =>
    matrix[KINDS[kind].list].map((row) => ({ kind, row })),
  );

const changeRows = (matrix, change) => ({
  ...matrix,
  ...Object.fromEntries(
    KIND_NAMES.map((kind) => {
      const { list } = KINDS[kind];
      return [list, matrix[list].map((row) => change(row, kind))];
    }),
  ),
});

// R4. The references in a links field, each one once, as they were typed.
export function readLinks(text = '') {
  const links = text.split(/[,;\r\n]/).map((link) => link.trim());
  return links.filter(
    (link, index) =>
      link !== '' &&
      links.findIndex((other) => plain(other) === plain(link)) === index,
  );
}

// The lowest number from 1 that is not in the list.
function firstFree(numbers) {
  let number = 1;
  while (numbers.includes(number)) number += 1;
  return number;
}

// R3. Returns a function that gives the next reference for a kind each time.
// rows: every row that already has one.
function referenceMaker(rows, kind) {
  const { letter } = KINDS[kind];
  // JavaScript can't add 1 to a longer number exactly.
  const form = new RegExp(`^${letter}(\\d{1,15})$`, 'i');
  const numbers = rows
    .flatMap(({ reference, links }) => [reference, ...readLinks(links)])
    .map((reference) => Number(reference.match(form)?.[1] ?? 0));
  // Not Math.max(...numbers), which fails on a very long list.
  let highest = numbers.reduce((a, b) => Math.max(a, b), 0);
  return () => {
    // The highest number there is has nothing after it.
    const next = highest === 10 ** 15 - 1 ? firstFree(numbers) : highest + 1;
    numbers.push(next);
    highest = Math.max(highest, next);
    return `${letter}${next}`;
  };
}

const rowsOf = (matrix) => allRows(matrix).map(({ row }) => row);

// R3. The next reference for a kind. Numbers in links count too, so a new row
// never picks up links meant for a deleted one. held: deleted rows that can
// still be undone.
export const nextReference = (matrix, kind, held = []) =>
  referenceMaker([...rowsOf(matrix), ...held], kind)();

const findRow = (matrix, reference) =>
  allRows(matrix).find(({ row }) => plain(row.reference) === plain(reference));

const swapLink = (text, from, to) =>
  text.replace(/[^,;\r\n]+/g, (part) =>
    plain(part) === plain(from) ? part.replace(part.trim(), () => to) : part,
  );

// R3. Gives a row another reference, and changes every link to it.
// Returns { matrix, held }, or { problem } in words when it can't be used.
export function changeReference(matrix, id, text, held = []) {
  const { reference: from } = rowsOf(matrix).find((row) => row.id === id);
  const to = text.trim();
  if (to === from) return { matrix, held };
  if (to === '') {
    return { problem: `A reference can't be empty, so it is still ${from}.` };
  }
  if (/[,;\r\n]/.test(to)) {
    return {
      problem: `A reference can't have a comma or semicolon, so it is still ${from}.`,
    };
  }
  const other = findRow(matrix, to);
  if (other && other.row.id !== id) {
    return {
      problem: `${other.row.reference} is already used, so it is still ${from}.`,
    };
  }
  const follow = (row) =>
    row.links === undefined
      ? row
      : { ...row, links: swapLink(row.links, from, to) };
  const after = changeRows(matrix, (row) =>
    row.id === id ? { ...follow(row), reference: to } : follow(row),
  );
  const heldAfter = held.map(follow);
  const isLong = ({ links = '' }) => links.length > LIMITS.links;
  if ([...rowsOf(after), ...heldAfter].some(isLong)) {
    return {
      problem: `${to} would make a list of links too long, so it is still ${from}.`,
    };
  }
  return { matrix: after, held: heldAfter };
}

const newRow = (kind, id, reference, text = '', extra = '') => ({
  id,
  reference,
  text,
  [KINDS[kind].extra]: extra,
});

const changeList = (matrix, kind, change) => {
  const { list } = KINDS[kind];
  return { ...matrix, [list]: change(matrix[list]) };
};

// R6. An empty row at the end of its list. links: what it is for.
export const addRow = (matrix, kind, id, { links = '', held } = {}) =>
  changeList(matrix, kind, (rows) => [
    ...rows,
    newRow(kind, id, nextReference(matrix, kind, held), '', links),
  ]);

// part is text, links or leftOut. A reference has rules of its own.
export const updateRow = (matrix, id, part, value) =>
  changeRows(matrix, (row) =>
    row.id === id ? { ...row, [part]: value.slice(0, LIMITS[part]) } : row,
  );

// The rows with these ids, to see if they have changed.
export const pickRows = (matrix, ids) =>
  rowsOf(matrix).filter(({ id }) => ids.includes(id));

// R9. Links to the row stay as typed.
export const deleteRows = (matrix, ids) => ({
  ...matrix,
  ...Object.fromEntries(
    KIND_NAMES.map((kind) => {
      const { list } = KINDS[kind];
      return [list, matrix[list].filter(({ id }) => !ids.includes(id))];
    }),
  ),
});

// R9. New rows go at the end, so the place is counted from the start. If the
// reference is used by now, the row gets the next one.
export function restoreRow(matrix, { kind, row, index }) {
  if (rowsOf(matrix).some(({ id }) => id === row.id)) return matrix;
  const reference = findRow(matrix, row.reference)
    ? nextReference(matrix, kind)
    : row.reference;
  return changeList(matrix, kind, (rows) => [
    ...rows.slice(0, index),
    { ...row, reference },
    ...rows.slice(index),
  ]);
}

// The rows and cells of a copied table or a plain list, as [{ line, cells }].
// Excel puts quotes around a cell with a line break in it. Other quotes are
// text.
function readCells(text) {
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

const oneLine = (text, lineBreak) =>
  text.trim().replace(/\s*\n\s*/g, lineBreak);

// R6. Adds the rows in a pasted list or table, all of them or none.
// Returns { matrix, ids }, or { problem } in words. makeId gives a new id each
// time.
export function addSeveral(matrix, kind, text, makeId, held = []) {
  const { extra } = KINDS[kind];
  const used = new Map(
    rowsOf(matrix).map(({ reference }) => [plain(reference), reference]),
  );
  const added = [];
  for (const { line, cells } of readCells(text)) {
    // The mark in front of a line in a list. Word puts a tab after it.
    const isMark =
      cells.length > 1 && /^\s*[-*\u2022\u2013\u00b7]\s*$/.test(cells[0]);
    const [first, ...others] = isMark ? cells.slice(1) : cells;
    const parts = [first.replace(/^\s*[-*\u2022\u2013]\s+/, ''), ...others];
    if (!parts.some(isFilled)) continue;
    const sayNo = (reason) => ({
      problem: `Line ${line}: ${reason} Nothing was added.`,
    });
    if (parts.slice(3).some(isFilled)) {
      return sayNo('There are more than three cells.');
    }
    const [reference, words, more = ''] =
      parts.length === 1 ? ['', parts[0]] : parts;
    const row = newRow(
      kind,
      makeId(),
      oneLine(reference, ' '),
      oneLine(words, ' '),
      oneLine(more, extra === 'links' ? ', ' : ' '),
    );
    if (/[,;]/.test(row.reference)) {
      return sayNo("A reference can't have a comma or semicolon.");
    }
    for (const [part, name] of [
      ['reference', 'The reference'],
      ['text', 'The text'],
      [extra, extra === 'links' ? 'The list of links' : 'The reason'],
    ]) {
      if (row[part].length > LIMITS[part]) {
        return sayNo(
          `${name} is ${row[part].length} characters. The most is ${LIMITS[part]}.`,
        );
      }
    }
    if (row.reference) {
      const key = plain(row.reference);
      if (used.has(key)) return sayNo(`${used.get(key)} is already used.`);
      used.set(key, row.reference);
    }
    added.push(row);
  }
  if (added.length === 0) return { problem: 'There is nothing to add yet.' };
  const next = referenceMaker([...rowsOf(matrix), ...held, ...added], kind);
  const rows = added.map((row) => ({
    ...row,
    reference: row.reference || next(),
  }));
  return {
    matrix: changeList(matrix, kind, (before) => [...before, ...rows]),
    ids: rows.map(({ id }) => id),
  };
}

const CAN_LINK_TO = {
  story: { kinds: ['requirement'], words: 'a requirement' },
  test: { kinds: ['requirement', 'story'], words: 'a story or a requirement' },
};

// R4 and R5. Works out what the links make. Returns { rows, table }.
// rows: [{ kind, row, targets, gaps }], in the order of the lists. targets are
// the ids that its links reach. gaps: [{ problem, message }].
// table: [{ id, requirement, stories, tests, leftOut, gaps }], one for each row
// of the matrix. requirement is null for a story or test without one.
export function trace(matrix) {
  const byReference = new Map(
    allRows(matrix).map((item) => [plain(item.row.reference), item]),
  );
  const rows = allRows(matrix).map(({ kind, row }) => {
    const targets = [];
    const gaps = [];
    const { reference } = row;
    if (!isFilled(row.text)) {
      gaps.push({ problem: 'noText', message: `${reference} has no text` });
    }
    for (const link of readLinks(row.links)) {
      const target = byReference.get(plain(link));
      const { kinds, words } = CAN_LINK_TO[kind];
      if (target && kinds.includes(target.kind)) targets.push(target.row.id);
      else {
        gaps.push({
          problem: 'brokenLink',
          message: `${reference} points to ${target?.row.reference ?? link}, which is not ${target ? words : 'in this matrix'}`,
        });
      }
    }
    return { kind, row, targets, gaps };
  });

  // For each row, the stories and tests that link to it.
  const pointing = new Map(rows.map(({ row }) => [row.id, []]));
  for (const item of rows) {
    for (const id of item.targets) pointing.get(id).push(item);
  }
  const linkedTo = (id, kind) =>
    pointing.get(id).filter((item) => item.kind === kind);
  for (const item of rows) {
    const { kind, row, gaps } = item;
    const add = (problem, message) => gaps.push({ problem, message });
    const hasTest = linkedTo(row.id, 'test').length > 0;
    const hasNoLinks = readLinks(row.links).length === 0;
    if (kind === 'requirement') {
      const isCovered = hasTest || linkedTo(row.id, 'story').length > 0;
      if (!isCovered && !isFilled(row.leftOut)) {
        add('notCovered', 'No story or test');
      }
    }
    if (kind === 'story') {
      if (hasNoLinks)
        add('noRequirement', `${row.reference} has no requirement`);
      if (!hasTest) add('noTest', `${row.reference} has no test`);
    }
    if (kind === 'test' && hasNoLinks) {
      add('checksNothing', `${row.reference} checks nothing`);
    }
  }

  const place = new Map(rows.map((item, index) => [item, index]));
  const line = (id, requirement, stories, direct) => {
    const found = new Set([
      ...direct,
      ...stories.flatMap(({ row }) => linkedTo(row.id, 'test')),
    ]);
    const tests = [...found].sort((a, b) => place.get(a) - place.get(b));
    const names = (items) => items.map(({ row }) => row.reference);
    const own = requirement ? [requirement] : [];
    return {
      id,
      requirement: requirement && {
        reference: requirement.row.reference,
        text: requirement.row.text,
      },
      stories: names(stories),
      tests: names(tests),
      leftOut: requirement?.row.leftOut.trim() ?? '',
      gaps: [...own, ...stories, ...tests].flatMap(({ gaps }) =>
        gaps.map(({ message }) => message),
      ),
    };
  };
  const isLoose = (kind) => (item) =>
    item.kind === kind && item.targets.length === 0;
  const table = [
    ...rows
      .filter(({ kind }) => kind === 'requirement')
      .map((item) =>
        line(
          item.row.id,
          item,
          linkedTo(item.row.id, 'story'),
          linkedTo(item.row.id, 'test'),
        ),
      ),
    ...rows
      .filter(isLoose('story'))
      .map((item) => line(item.row.id, null, [item], [])),
    ...rows
      .filter(isLoose('test'))
      .map((item) => line(item.row.id, null, [], [item])),
  ];
  return { rows, table };
}

// R1 and R7. The first thing missing, as { problem, item }, or null. item is
// the row that has it.
export function firstProblem(matrix) {
  if (matrix.requirements.length === 0) return { problem: 'noRequirements' };
  const { rows } = trace(matrix);
  for (const problem of PROBLEMS) {
    const item = rows.find(({ gaps }) =>
      gaps.some((gap) => gap.problem === problem),
    );
    if (item) return { problem, item };
  }
  return null;
}

// R1.
export const matrixStatus = (matrix) =>
  STATUS[firstProblem(matrix)?.problem ?? 'ready'];

// R7. What the callout says, or null when the matrix is ready. fieldId is where
// to go. Without one, the button adds a row of that kind with these links.
export function nextStep(matrix) {
  const first = firstProblem(matrix);
  if (!first) return null;
  if (first.problem === 'noRequirements') {
    return {
      message: 'Start with what was asked for.',
      action: 'Add a requirement',
      kind: 'requirement',
    };
  }
  const { row, gaps } = first.item;
  const { id, reference } = row;
  const toLink = { action: 'Go to the link', fieldId: `${id}-links` };
  const gap = gaps.find(({ problem }) => problem === first.problem);
  return {
    noText: {
      message: `${gap.message} yet.`,
      action: `Go to ${reference}`,
      fieldId: `${id}-text`,
    },
    brokenLink: { message: `${gap.message}.`, ...toLink },
    notCovered: {
      message: `Nothing covers ${reference} yet.`,
      action: `Add a story for ${reference}`,
      kind: 'story',
      links: reference,
    },
    noRequirement: { message: `${gap.message}. Who asked for it?`, ...toLink },
    noTest: {
      message: `${gap.message}.`,
      action: `Add a test for ${reference}`,
      kind: 'test',
      links: reference,
    },
    checksNothing: { message: `${gap.message} yet.`, ...toLink },
  }[first.problem];
}

// R8. A row with two problems is one gap.
export function countLabels(matrix) {
  const { requirements, stories, tests } = matrix;
  const leftOut = requirements.filter((row) => isFilled(row.leftOut)).length;
  const gaps = trace(matrix).rows.filter((item) => item.gaps.length > 0).length;
  const count = (id, number, one, many) => ({
    id,
    count: number,
    words: number === 1 ? one : many,
  });
  return [
    count('requirements', requirements.length, 'requirement', 'requirements'),
    count('stories', stories.length, 'story', 'stories'),
    count('tests', tests.length, 'test', 'tests'),
    count('leftOut', leftOut, 'left out', 'left out'),
    count('gaps', gaps, 'gap', 'gaps'),
  ];
}

// What Markdown says for a row without text. Import reads it as empty.
export const NO_TEXT = '(no text yet)';

// What the last part of each kind of row is called in Markdown.
export const LABELS = {
  requirement: 'Left out because',
  story: 'For',
  test: 'Checks',
};
const TYPED_LABEL = new RegExp(`(${Object.values(LABELS).join('|')}):`, 'gi');

// Text for one line of Markdown. A label, a period at the end or the words for
// no text get a mark if a visitor typed them. Markdown does not show the mark,
// and import can tell them from the real ones.
const markTyped = (text) => {
  const words = toMarkdownText(text)
    .replace(TYPED_LABEL, '$1\\:')
    .replace(/(?<!\\)((?:\\\\)*)\.$/, '$1\\.');
  return words.toLowerCase() === NO_TEXT ? `\\${words}` : words;
};
const endSentence = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);

function rowLine(kind, row) {
  const text = isFilled(row.text) ? endSentence(markTyped(row.text)) : NO_TEXT;
  const links = readLinks(row.links).map(markTyped).join(', ');
  const last =
    kind === 'requirement'
      ? isFilled(row.leftOut) && endSentence(markTyped(row.leftOut))
      : links;
  const name = kind[0].toUpperCase() + kind.slice(1);
  const start = `- **${name} ${toMarkdownText(row.reference)}.** ${text}`;
  return last ? `${start} ${LABELS[kind]}: ${last}` : start;
}

const gapWords = (gaps, leftOut) => {
  const all = leftOut ? [`Left out: ${leftOut}`, ...gaps] : gaps;
  // The reason may end with a period of its own.
  return all.length > 0
    ? [...all.slice(0, -1).map(endSentence), all.at(-1)].join(' ')
    : 'None';
};

// The matrix as rows of text, with the names of the columns first.
export const matrixCells = (matrix) => [
  ['Requirement', 'Stories', 'Tests', 'Gap'],
  ...trace(matrix).table.map(
    ({ requirement, stories, tests, leftOut, gaps }) => [
      requirement
        ? `${requirement.reference} ${requirement.text}`.trim()
        : 'No requirement',
      stories.join(', '),
      tests.join(', '),
      gapWords(gaps, leftOut),
    ],
  ),
];

// One matrix, for the clipboard. Rows with gaps are in it too.
export function toMarkdown(matrix) {
  const blocks = [`## ${toMarkdownText(matrix.title)}`];
  const items = allRows(matrix);
  if (items.length > 0) {
    const [head, ...rows] = matrixCells(matrix).map(
      (cells) =>
        `| ${cells.map((text) => toMarkdownText(text).replaceAll('|', '\\|')).join(' | ')} |`,
    );
    blocks.push(
      items.map(({ kind, row }) => rowLine(kind, row)).join('\n'),
      [head, '|---|---|---|---|', ...rows].join('\n'),
    );
  }
  return `${blocks.join('\n\n')}\n`;
}

// The matrix, to paste into a spreadsheet.
export const toCopiedTable = (matrix) => toCells(matrixCells(matrix));

// One row for each requirement, story and test. A matrix without any gets a row
// of its own. The number keeps two with the same title apart when they come
// back.
export const csvRows = ({ matrices }) =>
  matrices.flatMap((matrix, index) => {
    const shared = { matrix: matrix.title, 'matrix number': index + 1 };
    const { rows } = trace(matrix);
    if (rows.length === 0) return [shared];
    return rows.map(({ kind, row, gaps }) => ({
      ...shared,
      kind,
      reference: row.reference,
      text: row.text,
      'links to': row.links,
      'left out because': row.leftOut,
      gap: gapWords(gaps.map(({ message }) => message)),
    }));
  });

export function backupName(date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `matrices-backup-${day}.json`;
}

export const toBackup = (data) => JSON.stringify(data, null, 2);

// The work in a backup file, or null if it is not one.
export function readBackup(text) {
  try {
    const data = JSON.parse(text);
    return isSavedWork(data) ? data : null;
  } catch {
    return null;
  }
}

export function restoreQuestion(here, inBackup) {
  const mine = here === 1 ? 'your matrix' : `your ${here} matrices`;
  const theirs = inBackup === 1 ? 'the one' : `the ${inBackup}`;
  return `Replace ${mine} with ${theirs} in this backup?`;
}

// makeId gives a new id each time it is called.
const withNewIds = (matrix, makeId, now) => ({
  ...changeRows(matrix, (row) => ({ ...row, id: makeId() })),
  id: makeId(),
  updatedAt: now,
});

// R2.
export const copyMatrix = (matrix, makeId, now) => ({
  ...withNewIds(matrix, makeId, now),
  title: cutTitle(`Copy of ${matrix.title}`),
});

// R12. rows: [{ kind, reference, text, extra }]. One without a reference gets
// the first number that no other row has. Links don't count, because in a file
// without references they can only mean the place in the list. addImported
// gives everything its real id.
export function importedMatrix(title, rows) {
  const used = new Set(rows.map(({ reference }) => plain(reference)));
  const firstUnused = (letter) => {
    let number = 1;
    while (used.has(plain(`${letter}${number}`))) number += 1;
    used.add(plain(`${letter}${number}`));
    return `${letter}${number}`;
  };
  return rows.reduce(
    (matrix, { kind, reference, text, extra }, index) =>
      changeList(matrix, kind, (before) => [
        ...before,
        newRow(
          kind,
          `row-${index}`,
          reference || firstUnused(KINDS[kind].letter),
          text,
          extra,
        ),
      ]),
    { ...createMatrix('', ''), title: title || UNTITLED },
  );
}

// R12. At the end, in the order of the file. The first one opens.
export function addImported(data, imported, makeId, now) {
  const matrices = imported.map((matrix) => withNewIds(matrix, makeId, now));
  return {
    matrices: [...data.matrices, ...matrices],
    selectedId: matrices[0].id,
  };
}

// Takes an import back out. before is the work from before it, and ids are the
// matrices it added.
export function undoImport(data, before, ids) {
  const matrices = data.matrices.filter(({ id }) => !ids.includes(id));
  if (!ids.includes(data.selectedId)) return { ...data, matrices };
  const last = matrices.find(({ id }) => id === before.selectedId);
  return { matrices, selectedId: (last ?? matrices[0])?.id ?? null };
}

// The next matrix down is selected, or the one above if it was the last.
export function deleteMatrix(data, id) {
  const index = data.matrices.findIndex((matrix) => matrix.id === id);
  if (index === -1) return data;
  const matrices = data.matrices.filter((matrix) => matrix.id !== id);
  const neighbor = matrices[Math.min(index, matrices.length - 1)];
  return { matrices, selectedId: neighbor?.id ?? null };
}

// R9. before is the work just before the matrix was deleted. New matrices go
// on top, so the place is counted from the end.
export function restoreMatrix(data, before, id) {
  if (data.matrices.some((matrix) => matrix.id === id)) return data;
  const index = before.matrices.findIndex((matrix) => matrix.id === id);
  const below = before.matrices.length - 1 - index;
  const place = Math.max(0, data.matrices.length - below);
  return {
    matrices: [
      ...data.matrices.slice(0, place),
      before.matrices[index],
      ...data.matrices.slice(place),
    ],
    selectedId: id,
  };
}

const allText = (item, keys) =>
  keys.every((key) => typeof item?.[key] === 'string');

const isUnique = (values) => new Set(values).size === values.length;

const isMatrix = (matrix) => {
  if (!allText(matrix, ['id', 'title', 'updatedAt'])) return false;
  const hasRows = KIND_NAMES.every((kind) => {
    const { list, extra } = KINDS[kind];
    return (
      Array.isArray(matrix[list]) &&
      matrix[list].every(
        (row) =>
          allText(row, ['id', 'reference', 'text', extra]) &&
          isFilled(row.reference) &&
          !/[,;\r\n]/.test(row.reference),
      )
    );
  });
  if (!hasRows) return false;
  const rows = allRows(matrix).map(({ row }) => row);
  return (
    isUnique(rows.map(({ id }) => id)) &&
    isUnique(rows.map(({ reference }) => plain(reference)))
  );
};

// R10. Whether saved data has the shape in the spec.
export const isSavedWork = (data) =>
  Array.isArray(data?.matrices) &&
  data.matrices.every(isMatrix) &&
  isUnique(data.matrices.map(({ id }) => id)) &&
  (data.selectedId === null || typeof data.selectedId === 'string');

// R10. Opening another matrix is not a change to the work.
export const isSameWork = (a, b) =>
  JSON.stringify(a.matrices) === JSON.stringify(b.matrices);
