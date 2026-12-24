import { expect, test } from 'vitest';
import {
  addCard,
  addImported,
  calculationWords,
  cardStatus,
  changePart,
  changeWords,
  copyCard,
  countLabels,
  createCard,
  CSV_COLUMNS,
  deleteCard,
  EMPTY,
  firstProblem,
  isSameWork,
  isSavedWork,
  nextStep,
  renameCard,
  restoreCard,
  selectCard,
  settleNumber,
  shownParts,
  STATUS,
  undoImport,
  UNTITLED,
  updateCard,
} from './logic.js';
import sample from './sample.json';
import { orders, readyCard } from './testCards.js';

const fresh = () => createCard('new', 'now');
const statusOf = (parts) => cardStatus(readyCard(parts));
const messageOf = (parts) => nextStep(readyCard(parts)).message;
const partOf = (parts) => firstProblem(readyCard(parts))?.part;
const counts = (card) => countLabels(card).map(({ count }) => count);

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(Object.values(STATUS)).size).toBe(Object.keys(STATUS).length);
  expect(Object.values(STATUS).at(-1)).toBe('Ready');
});

test('R1: a card with everything is ready', () => {
  expect(statusOf()).toBe('Ready');
  expect(nextStep(readyCard())).toBeNull();
  expect(cardStatus(orders())).toBe('Ready');
});

test('R1: each status, and the field it goes to', () => {
  const cases = [
    [{ title: UNTITLED }, 'Name the measure', 'title'],
    [{ kind: '' }, 'Say how it is worked out', 'kind'],
    [{ what: ' ' }, 'Say how it is worked out', 'what'],
    [{ outOf: '' }, 'Say how it is worked out', 'outOf'],
    [{ kind: 'number' }, 'Say how it is worked out', 'unit'],
    [
      { outOf: 'ORDERS  delivered on the promised day' },
      'Say how it is worked out',
      'outOf',
    ],
    [{ leftOut: '' }, 'Say what is left out', 'leftOut'],
    [{ source: '' }, 'Say where it comes from', 'source'],
    [{ every: '' }, 'Say where it comes from', 'every'],
    [{ baseline: 'lots' }, 'Fix a number', 'baseline'],
    [{ target: '1,000', baseline: '' }, 'Fix a number', 'target'],
    [{ baseline: '' }, 'Measure the baseline', 'baseline'],
    [{ baselineFrom: '' }, 'Measure the baseline', 'baselineFrom'],
    [{ better: '' }, 'Set the target', 'better'],
    [{ target: '' }, 'Set the target', 'target'],
    [{ targetBy: '' }, 'Set the target', 'targetBy'],
    [{ target: '75' }, 'Check the target', 'target'],
    [{ better: 'lower' }, 'Check the target', 'target'],
    [{ owner: '  ' }, 'Say who owns it', 'owner'],
    [{ watch: '' }, 'Ask what could get worse', 'watch'],
  ];
  for (const [parts, status, part] of cases) {
    expect(statusOf(parts), JSON.stringify(parts)).toBe(status);
    expect(partOf(parts), JSON.stringify(parts)).toBe(part);
  }
});

test('R1: the first status that fits wins', () => {
  // Empty parts filled in one by one, in the order of the statuses.
  const steps = [
    ['Name the measure', { title: 'On-time delivery' }],
    ['Say how it is worked out', { kind: 'share', what: 'a', outOf: 'b' }],
    ['Say what is left out', { leftOut: 'Nothing' }],
    ['Say where it comes from', { source: 'c', every: 'week' }],
    ['Measure the baseline', { baseline: '0', baselineFrom: 'May' }],
    ['Set the target', { better: 'higher', target: '5', targetBy: 'June' }],
    ['Say who owns it', { owner: 'Shop manager' }],
    ['Ask what could get worse', { watch: 'd' }],
  ];
  let card = fresh();
  for (const [status, parts] of steps) {
    expect(cardStatus(card)).toBe(status);
    card = { ...card, ...parts };
  }
  expect(cardStatus(card)).toBe('Ready');
});

test('R1: a number to fix and a wrong target keep their place in the order', () => {
  expect(statusOf({ source: '', baseline: 'lots' })).toBe(
    'Say where it comes from',
  );
  expect(statusOf({ target: '75', owner: '', watch: '' })).toBe(
    'Check the target',
  );
});

test('R1: a target that is the same is fine, and 0 is a number', () => {
  expect(statusOf({ target: '82' })).toBe('Ready');
  expect(statusOf({ target: '82', better: 'lower' })).toBe('Ready');
  expect(statusOf({ baseline: '0' })).toBe('Ready');
});

test('R3: which parts each kind asks for', () => {
  const extra = (kind) =>
    shownParts({ kind }).filter((p) => ['what', 'outOf', 'unit'].includes(p));
  expect(extra('')).toEqual([]);
  expect(extra('number')).toEqual(['what', 'unit']);
  expect(extra('share')).toEqual(['what', 'outOf']);
  expect(extra('average')).toEqual(['what', 'outOf', 'unit']);
  expect(extra('other')).toEqual(['what', 'unit']);
});

test('R3: a hidden part stays, and does not count', () => {
  const card = readyCard({ unit: 'x' });
  const number = changePart(card, 'kind', 'number');
  expect(number.outOf).toBe(card.outOf);
  expect(cardStatus(number)).toBe('Ready');
  // The same words in a hidden part are no problem.
  expect(cardStatus({ ...number, outOf: number.what })).toBe('Ready');
  expect(changePart(number, 'kind', 'share')).toEqual(card);
});

test('R3: text stops at its limit', () => {
  const card = changePart(fresh(), 'source', 'x'.repeat(161));
  expect(card.source).toHaveLength(160);
});

test('R4: leaving the field only takes a % off a share that can be used', () => {
  const settled = (card) => settleNumber(card, 'target').target;
  expect(settled(readyCard({ target: '82 %' }))).toBe('82');
  for (const target of ['101%', '82%%', '%', 'lots%', 'lots '])
    expect(settled(readyCard({ target })), target).toBe(target);
  expect(settled(orders({ target: '9%' }))).toBe('9%');
});

test('R5: the change of a share is in percentage points', () => {
  expect(changeWords(readyCard())).toBe('Up 13 percentage points');
  expect(changeWords(readyCard({ target: '83' }))).toBe(
    'Up 1 percentage point',
  );
  expect(changeWords(readyCard({ target: '82' }))).toBe('Stay at 82%');
});

test('R5: the change of the other kinds has a unit and a percent', () => {
  expect(changeWords(orders())).toBe('Down 300 orders (25%)');
  const up = (baseline, target) =>
    changeWords(orders({ better: 'higher', baseline, target }));
  expect(up('0', '5')).toBe('Up 5 orders');
  expect(up('-50', '10.5')).toBe('Up 60.5 orders');
  expect(up('0.1', '0.3')).toBe('Up 0.2 orders (200%)');
  expect(up('1000000', '1000001')).toBe('Up 1 orders (less than 0.1%)');
  expect(up('3', '4')).toBe('Up 1 orders (33.3%)');
  expect(changeWords(orders({ unit: '' }))).toBe('Down 300 (25%)');
});

test('R5: no change until it can be said', () => {
  for (const parts of [
    { kind: '' },
    { better: '' },
    { target: '' },
    { baseline: 'lots' },
    { target: '75' },
  ])
    expect(changeWords(readyCard(parts)), JSON.stringify(parts)).toBeNull();
});

test('R5: the calculation in one sentence', () => {
  const words = (parts) => calculationWords(readyCard(parts));
  expect(words()).toBe(
    'Orders delivered on the promised day, out of all orders delivered. One number for each month.',
  );
  expect(words({ kind: 'average', what: 'Minutes.', outOf: 'calls. ' })).toBe(
    'Minutes, divided by calls. One number for each month.',
  );
  expect(words({ kind: 'number', what: 'Which orders?', every: 'day' })).toBe(
    'Which orders? One number for each day.',
  );
});

test('R5: the calculation says which part is not given yet', () => {
  const words = (parts) => calculationWords(readyCard(parts));
  const rest = ' One number for each month.';
  expect(words({ outOf: '' })).toBe(
    `Orders delivered on the promised day, out of (not given yet).${rest}`,
  );
  expect(words({ kind: '' })).toBe(`Not given yet.${rest}`);
  expect(words({ what: '', outOf: ' ' })).toBe(`Not given yet.${rest}`);
  // The second part is hidden, so it does not count.
  expect(words({ kind: 'number', what: '' })).toBe(`Not given yet.${rest}`);
  expect(calculationWords(orders({ every: '' }))).toBe(
    'Orders sent back. One number for each: not given yet.',
  );
});

test('R6: the callout asks for the first thing missing', () => {
  expect(messageOf({ kind: 'average', outOf: '' })).toBe(
    'Divided by what? An average needs a number to divide by.',
  );
  const same = 'orders delivered on the promised day';
  expect(messageOf({ outOf: same })).toContain('always 100%');
  expect(messageOf({ kind: 'average', unit: 'x', outOf: same })).toContain(
    'always 1.',
  );
  expect(messageOf({ baseline: '1,200' })).toBe(
    'Baseline: type numbers without commas, such as 1000 or 1.5.',
  );
  expect(messageOf({ target: '"x"' })).toBe('Target: ""x"" is not a number.');
  expect(messageOf({ target: '75' })).toBe(
    'Higher is better, but the target of 75% is below the baseline of 82%. Which one is wrong?',
  );
  expect(nextStep(orders({ target: '1300' })).message).toBe(
    'Lower is better, but the target of 1300 orders is above the baseline of 1200 orders. Which one is wrong?',
  );
});

test('R6: every status but Ready has a message, a button and a field', () => {
  const cases = {
    noName: { title: UNTITLED },
    noCalculation: { kind: '' },
    noLeftOut: { leftOut: '' },
    noSource: { source: '' },
    badNumber: { baseline: 'lots' },
    noBaseline: { baseline: '' },
    noTarget: { target: '' },
    wrongTarget: { target: '75' },
    noOwner: { owner: '' },
    noWatch: { watch: '' },
  };
  expect([...Object.keys(cases), 'ready']).toEqual(Object.keys(STATUS));
  for (const [problem, parts] of Object.entries(cases)) {
    expect(statusOf(parts)).toBe(STATUS[problem]);
    const { message, action, part } = nextStep(readyCard(parts));
    expect(message, problem).toMatch(/[?.]$/);
    expect(action, problem).toMatch(/^(Go to|Name it)/);
    expect(part, problem).toBeTruthy();
  }
  for (const kind of ['number', 'share', 'average', 'other']) {
    const { message } = nextStep(readyCard({ kind, what: '' }));
    expect(message, kind).toMatch(/[?.]$/);
  }
});

test('R7: counts', () => {
  expect(counts(fresh())).toEqual(['0 of 12', 12]);
  expect(counts(changePart(fresh(), 'kind', 'average'))).toEqual([
    '1 of 15',
    14,
  ]);
  expect(counts(readyCard())).toEqual(['14 of 14', 0]);
  expect(counts(orders())).toEqual(['14 of 14', 0]);
  expect(counts(readyCard({ baseline: 'lots' }))).toEqual(['13 of 14', 1]);
  expect(counts(readyCard({ target: '75' }))).toEqual(['14 of 14', 1]);
  expect(counts(readyCard({ what: 'a', outOf: 'A' }))).toEqual(['14 of 14', 1]);
  // Two empty parts are missing, not the same.
  expect(counts(readyCard({ what: '', outOf: '' }))).toEqual(['12 of 14', 2]);
});

test('R2: titles', () => {
  expect(renameCard(readyCard(), ' ').title).toBe(UNTITLED);
  const copy = copyCard(readyCard({ title: 'x'.repeat(80) }), 'copy', 'later');
  expect(copy.title).toBe(`Copy of ${'x'.repeat(72)}`);
  expect(copy).toMatchObject({ id: 'copy', owner: 'Delivery manager' });
});

const three = {
  cards: ['a', 'b', 'c'].map((id) => readyCard({ id, title: id })),
  selectedId: 'b',
};
const ids = ({ cards }) => cards.map(({ id }) => id).join('');

test('new cards go on top, and only the open one changes', () => {
  const added = addCard(three, fresh());
  expect(ids(added)).toBe('newabc');
  expect(added.selectedId).toBe('new');
  expect(selectCard(three, 'gone')).toBe(three);
  const change = (card) => renameCard(card, 'z');
  const after = updateCard(three, 'b', change, 'later');
  expect(after.cards.map(({ title }) => title)).toEqual(['a', 'z', 'c']);
  expect(after.cards[1].updatedAt).toBe('later');
});

test('R8: a deleted card comes back in its place', () => {
  const after = deleteCard(three, 'b');
  expect(ids(after)).toBe('ac');
  expect(after.selectedId).toBe('c');
  expect(restoreCard(after, three, 'b')).toEqual(three);
  expect(ids(restoreCard(addCard(after, fresh()), three, 'b'))).toBe('newabc');
  expect(
    deleteCard({ cards: [readyCard()], selectedId: 'x' }, 'card-1'),
  ).toEqual(EMPTY);
});

test('R11: an import goes to the end, and comes out again', () => {
  let next = 0;
  const after = addImported(
    three,
    [fresh(), fresh()],
    () => `n${(next += 1)}`,
    'x',
  );
  expect(ids(after)).toBe('abcn1n2');
  expect(after.selectedId).toBe('n1');
  expect(undoImport(after, three, ['n1', 'n2'])).toEqual(three);
});

test('R9: saved work has to have the right shape', () => {
  expect(isSavedWork(EMPTY)).toBe(true);
  expect(isSavedWork(three)).toBe(true);
  for (const bad of [
    null,
    { cards: 'x', selectedId: null },
    { cards: [readyCard({ kind: 'ratio' })], selectedId: null },
    { cards: [readyCard({ owner: 5 })], selectedId: null },
    { cards: [readyCard(), readyCard()], selectedId: null },
    { cards: [], selectedId: 5 },
  ])
    expect(isSavedWork(bad)).toBe(false);
  expect(isSameWork(three, { ...three, selectedId: 'a' })).toBe(true);
  expect(isSameWork(three, deleteCard(three, 'a'))).toBe(false);
});

test('a copy made before the visitor leaves a number has no % either', () => {
  const copy = copyCard(
    readyCard({ baseline: '82%', target: '95 %' }),
    'b',
    '',
  );
  expect(copy).toMatchObject({ baseline: '82', target: '95' });
});

test('AC-89: the samples are saved work, and show everything', () => {
  expect(isSavedWork(sample)).toBe(true);
  expect(sample.cards).toHaveLength(14);
  const statuses = sample.cards.map(cardStatus);
  expect(new Set(statuses)).toEqual(new Set(Object.values(STATUS)));
  const ready = sample.cards.filter((one) => cardStatus(one) === STATUS.ready);
  expect(ready.map(({ kind }) => kind).sort()).toEqual([
    'average',
    'number',
    'other',
    'share',
  ]);
  expect(ready.some((one) => one.baseline === one.target)).toBe(true);
  // Roles and teams only. Someone new here has to be one too.
  const owners = sample.cards.map(({ owner }) => owner).filter(Boolean);
  expect([...new Set(owners)].sort()).toEqual([
    'Caretaker',
    'Delivery manager',
    'Head baker',
    'Kitchen team',
    'Library desk',
    'Member service',
    'Museum office',
    'Service desk',
    'Volunteer coordinator',
    'Waste team',
    'Web shop manager',
    'Workshop lead',
  ]);
});
