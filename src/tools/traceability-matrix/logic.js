// The rules from specs/traceability-matrix.md. Nothing here changes the work
// it is given. Functions that edit return a new copy.

export const TITLE_LIMIT = 80;
export const UNTITLED = 'Untitled matrix';

// The most characters each field takes.
export const LIMITS = { reference: 20, text: 240, links: 240, leftOut: 240 };

// The three lists, in the order they are shown. list: where the matrix keeps
// them. letter: what their references start with. extra: their last field.
export const KINDS = {
  requirement: { list: 'requirements', letter: 'R', extra: 'leftOut' },
  story: { list: 'stories', letter: 'S', extra: 'links' },
  test: { list: 'tests', letter: 'T', extra: 'links' },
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
].map((key) => ({ key, label: key }));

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

// R3. The next reference for a kind. Numbers in links count too, so a new row
// never picks up links meant for a deleted one. held: deleted rows that can
// still be undone.
export function nextReference(matrix, kind, held = []) {
  const { letter } = KINDS[kind];
  // JavaScript can't add 1 to a longer number exactly.
  const form = new RegExp(`^${letter}(\\d{1,15})$`, 'i');
  const numbers = [...allRows(matrix).map(({ row }) => row), ...held]
    .flatMap(({ reference, links }) => [reference, ...readLinks(links)])
    .map((reference) => Number(reference.match(form)?.[1] ?? 0));
  const highest = Math.max(0, ...numbers);
  // The highest number there is has nothing after it.
  return `${letter}${highest === 10 ** 15 - 1 ? firstFree(numbers) : highest + 1}`;
}

const findRow = (matrix, reference) =>
  allRows(matrix).find(({ row }) => plain(row.reference) === plain(reference));

const swapLink = (text, from, to) =>
  text.replace(/[^,;\r\n]+/g, (part) =>
    plain(part) === plain(from) ? part.replace(part.trim(), () => to) : part,
  );

// R3. Gives a row another reference, and changes every link to it.
// Returns { matrix, held }, or { problem } in words when it can't be used.
export function changeReference(matrix, id, text, held = []) {
  const { reference: from } = allRows(matrix)
    .map(({ row }) => row)
    .find((row) => row.id === id);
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
  if ([...allRows(after).map(({ row }) => row), ...heldAfter].some(isLong)) {
    return {
      problem: `${to} would make a list of links too long, so it is still ${from}.`,
    };
  }
  return { matrix: after, held: heldAfter };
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

  const linkedTo = (id, kind) =>
    rows.filter((item) => item.kind === kind && item.targets.includes(id));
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

  const line = (id, requirement, stories, direct) => {
    const isHere = ({ row, targets }) =>
      direct.some((test) => test.row.id === row.id) ||
      stories.some((story) => targets.includes(story.row.id));
    const tests = rows.filter((item) => item.kind === 'test' && isHere(item));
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
