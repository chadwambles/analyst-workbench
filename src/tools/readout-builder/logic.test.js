import { describe, expect, test } from 'vitest';
import { readChoice } from './choices.js';
import {
  addFact,
  addImported,
  addReadout,
  asksWhyNoProblem,
  asksWhyOneSided,
  changePart,
  copyReadout,
  countLabels,
  createReadout,
  CSV_COLUMNS,
  deleteFacts,
  deleteReadout,
  EMPTY,
  FACT_LIMIT,
  isSameWork,
  isSavedWork,
  moveFact,
  newFact,
  nextStep,
  readoutStatus,
  renameReadout,
  restoreFact,
  restoreReadout,
  saysTheSame,
  selectReadout,
  STATUS,
  undoImport,
  UNTITLED,
  updateFact,
  updateReadout,
} from './logic.js';
import sample from './sample.json';
import { factsOf, readoutOf } from './testReadouts.js';

const maker = () => {
  let number = 0;
  return () => `new${(number += 1)}`;
};
const texts = ({ facts }) => facts.map(({ text }) => text);

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  const statuses = Object.values(STATUS);
  expect(new Set(statuses).size).toBe(statuses.length);
  expect(statuses.at(-1)).toBe('Ready');
});

const PROBLEM = 'A | problem | both | Costs more | Fix it';
const GOOD = 'B | good | both | Saves time | Keep it';

describe('R1 and R9. The status, and what the callout says', () => {
  test.each([
    ['a new title', { title: UNTITLED }, 'untitled', undefined, /about\?$/],
    ['no facts', { facts: [] }, 'noFacts', undefined, /know now/],
    [
      'a fact without words',
      { facts: factsOf(PROBLEM, ' | good') },
      'unfinished',
      'f2-text',
      /^Fact 2 has no words yet\.$/,
    ],
    [
      'a fact without a kind',
      { facts: factsOf('A') },
      'unfinished',
      'f1-kind',
      /^Is fact 1 a problem/,
    ],
    [
      'no problem',
      { facts: factsOf(GOOD) },
      'noProblem',
      'r1-noProblemReason',
      /^Nothing here is a problem/,
    ],
    [
      'nothing for the sponsor',
      { facts: factsOf('A | problem | team | | Fix it') },
      'oneEmpty',
      'f1-goesTo',
      /^The sponsor gets no facts\./,
    ],
    [
      'nothing for the team',
      { facts: factsOf('A | problem | sponsor | Costs more') },
      'oneEmpty',
      'f1-goesTo',
      /^The team gets no facts\./,
    ],
    [
      'a problem only the team hears about',
      { facts: factsOf(GOOD, 'A | problem | team | | Fix it') },
      'oneSided',
      'f2-goesTo',
      /^Only the team hears about fact 2, and it is a problem\. Tell the sponsor too, or say why not\.$/,
    ],
    [
      'a problem only the sponsor hears about',
      { facts: factsOf(GOOD, 'A | problem | sponsor | Costs more') },
      'oneSided',
      'f2-goesTo',
      /^Only the sponsor hears .* Tell the team too/,
    ],
    [
      'no meaning for either',
      { facts: factsOf(PROBLEM, 'B | good') },
      'noMeaning',
      'f2-sponsor',
      /^What does fact 2 mean for the sponsor\?/,
    ],
    [
      'no meaning for the team',
      { facts: factsOf('A | problem | both | Costs more | ') },
      'noMeaning',
      'f1-team',
      /^What does the team do with fact 1\?$/,
    ],
    [
      'the same for both',
      { facts: factsOf('A | problem | both | Costs  more | costs more') },
      'noMeaning',
      'f1-team',
      /^Fact 1 says the same to both\./,
    ],
    ['no need', { need: '' }, 'noNeed', 'r1-need', /Nothing is an answer too/],
    [
      'a decision without words',
      { needWhat: ' ' },
      'noNeed',
      'r1-needWhat',
      /should the sponsor decide\?$/,
    ],
    [
      'help without words',
      { need: 'help', needWhat: '' },
      'noNeed',
      'r1-needWhat',
      /need help with\?$/,
    ],
    ['no date for it', { needBy: '' }, 'noNeed', 'r1-needBy', /^By when/],
    [
      'no bottom line',
      { bottomLine: '  ', asOf: '' },
      'noBottomLine',
      'r1-bottomLine',
      /only one sentence/,
    ],
    ['no date', { asOf: '' }, 'noDate', 'r1-asOf', /^When were these/],
    [
      'a fact without words or a kind',
      { facts: factsOf(PROBLEM, '') },
      'unfinished',
      'f2-text',
      /^Fact 2 has no words yet/,
    ],
  ])('%s', (_, parts, status, fieldId, message) => {
    const readout = readoutOf(parts);
    expect(readoutStatus(readout)).toBe(STATUS[status]);
    const next = nextStep(readout);
    expect(next.fieldId).toBe(fieldId);
    expect(next.message).toMatch(message);
    const [id, part] = fieldId?.split('-') ?? [];
    const actions = {
      noProblemReason: 'Go to the reason',
      need: 'Go to what you need',
      needWhat: 'Go to what you need',
      needBy: 'Go to what you need',
      bottomLine: 'Go to the bottom line',
      asOf: 'Go to the date',
    };
    const other = status === 'untitled' ? 'Name it' : 'Add a fact';
    expect(next.action).toBe(
      id?.startsWith('f') ? `Go to fact ${id[1]}` : (actions[part] ?? other),
    );
    expect(Boolean(next.isTitle)).toBe(status === 'untitled');
  });

  test('nothing missing is Ready, without a callout', () => {
    for (const parts of [
      {},
      { need: 'nothing', needWhat: '', needBy: '' },
      { facts: factsOf(GOOD), noProblemReason: 'It is only one shop' },
      {
        facts: factsOf(GOOD, 'A | problem | team | | Fix it'),
        oneVersionReason: 'It is fixed today',
      },
      { facts: factsOf(PROBLEM, 'C | know | team | same | same') },
    ]) {
      expect(readoutStatus(readoutOf(parts))).toBe('Ready');
      expect(nextStep(readoutOf(parts))).toBeNull();
    }
  });

  test('fixing the first thing shows the next one, in order', () => {
    let readout = createReadout('r1', 'now');
    const seen = [readoutStatus(readout)];
    for (const parts of [
      { title: 'Named' },
      { facts: factsOf('A | | team') },
      { facts: factsOf('A | good | team') },
      { facts: factsOf('A | problem | team') },
      { facts: factsOf('A | problem | team', 'B | good') },
      { facts: factsOf('A | problem', 'B | good') },
      { facts: factsOf(PROBLEM, GOOD) },
      { need: 'nothing' },
      { bottomLine: 'It works' },
      { asOf: 'today' },
    ]) {
      readout = { ...readout, ...parts };
      seen.push(readoutStatus(readout));
    }
    expect(seen).toEqual(Object.values(STATUS));
  });

  test('the first row that fits wins', () => {
    const facts = factsOf('A | problem | team');
    expect(readoutStatus(readoutOf({ facts }))).toBe(STATUS.oneEmpty);
    expect(readoutStatus(createReadout('a', 'now'))).toBe(STATUS.untitled);
  });
});

test('R2. The title falls back, and is cut', () => {
  expect(renameReadout(readoutOf(), '  ').title).toBe(UNTITLED);
  expect(renameReadout(readoutOf(), 'x'.repeat(81)).title).toHaveLength(80);
});

test('R2. A copy has everything but the two reasons, and ids of its own', () => {
  const readout = readoutOf({ noProblemReason: 'a', oneVersionReason: 'b' });
  const copy = copyReadout(readout, maker(), 'now');
  expect(copy).toEqual({
    ...readout,
    id: 'new1',
    title: 'Copy of Online returns pilot',
    noProblemReason: '',
    oneVersionReason: '',
    facts: readout.facts.map((fact, i) => ({ ...fact, id: `new${i + 2}` })),
    updatedAt: 'now',
  });
  const long = readoutOf({ title: 'x'.repeat(80) });
  expect(copyReadout(long, maker(), 'now').title).toHaveLength(80);
});

describe('R3 and R8. The facts', () => {
  test('a new one is at the end, goes to both and has no kind', () => {
    const { facts } = addFact(readoutOf(), 'n');
    expect(facts.at(-1)).toEqual(newFact('n'));
    expect(facts.at(-1)).toMatchObject({ kind: '', goesTo: 'both' });
  });

  test('30 is the most', () => {
    const facts = Array.from({ length: FACT_LIMIT }, (_, i) => newFact(`${i}`));
    const full = readoutOf({ facts });
    expect(addFact(full, 'n')).toBe(full);
    expect(restoreFact(full, { fact: newFact('n'), index: 0 })).toBe(full);
  });

  test('moves to a place', () => {
    const readout = readoutOf({ facts: factsOf('A', 'B', 'C') });
    expect(texts(moveFact(readout, 'f3', 1))).toEqual(['C', 'A', 'B']);
    expect(texts(moveFact(readout, 'f1', 3))).toEqual(['B', 'C', 'A']);
    expect(moveFact(readout, 'gone', 1)).toBe(readout);
  });

  test('a deleted one comes back in its place, once', () => {
    const readout = readoutOf({ facts: factsOf('A', 'B', 'C') });
    const held = { fact: readout.facts[1], index: 1 };
    const without = deleteFacts(readout, ['f2']);
    expect(texts(without)).toEqual(['A', 'C']);
    expect(restoreFact(without, held)).toEqual(readout);
    expect(restoreFact(readout, held)).toBe(readout);
  });

  test('text is cut at its limit, and a choice is not', () => {
    const readout = readoutOf();
    const change = (part, value) =>
      updateFact(readout, 'f1', part, value).facts[0][part];
    for (const part of ['text', 'sponsor', 'team']) {
      expect(change(part, 'x'.repeat(241))).toHaveLength(240);
    }
    expect(change('goesTo', 'sponsor')).toBe('sponsor');
  });
});

test('R4. The reasons are asked for only when they are needed', () => {
  const asks = (...lines) => {
    const readout = readoutOf({ facts: factsOf(...lines) });
    return [asksWhyNoProblem(readout), asksWhyOneSided(readout)];
  };
  expect(asks()).toEqual([false, false]);
  expect(asks(GOOD, 'C')).toEqual([false, false]);
  expect(asks(GOOD)).toEqual([true, false]);
  expect(asks(GOOD, 'C | know | team')).toEqual([true, false]);
  expect(asks('A | problem | team')).toEqual([false, true]);
  // Also while another fact is unfinished.
  expect(asks('A | problem | sponsor', '')).toEqual([false, true]);
});

test('R5. Parts are cut at their limits', () => {
  const change = (part) =>
    changePart(readoutOf(), part, 'x'.repeat(300))[part].length;
  expect(change('asOf')).toBe(60);
  expect(change('needBy')).toBe(60);
  expect(change('bottomLine')).toBe(240);
  for (const part of ['needWhat', 'noProblemReason', 'oneVersionReason']) {
    expect(change(part)).toBe(240);
  }
  expect(changePart(readoutOf(), 'need', 'help').need).toBe('help');
});

describe('R10. Counts', () => {
  const counts = (readout) => countLabels(readout).map(({ count }) => count);

  test('a new readout', () => {
    const readout = createReadout('a', 'now');
    expect(counts(readout)).toEqual([0, 0, 0, 0, 5]);
    expect(counts({ ...readout, need: 'nothing' })).toEqual([0, 0, 0, 0, 4]);
  });

  test('a fact with several problems is one gap', () => {
    // The title, the need, the bottom line and the date are the other four.
    const readout = { ...createReadout('a', 'now'), facts: factsOf('') };
    expect(counts(readout)).toEqual([1, 0, 0, 0, 5]);
  });

  test('rows 4 and 5 wait for the facts, and row 6 does not', () => {
    const gaps = (...lines) =>
      counts(readoutOf({ facts: factsOf(...lines) })).at(-1);
    expect(gaps(GOOD)).toBe(1);
    expect(gaps(GOOD, 'C')).toBe(1);
    expect(gaps('A | problem | team | | Fix it')).toBe(2);
    expect(gaps('A | problem | team | | Fix it', '')).toBe(2);
    expect(gaps(PROBLEM)).toBe(0);
  });

  test('one of something has its own words', () => {
    const words = countLabels(readoutOf({ facts: factsOf(PROBLEM) })).map(
      (label) => label.words,
    );
    expect(words).toEqual([
      'fact',
      'problem',
      'words for the sponsor',
      'words for the team',
      'gaps',
    ]);
  });
});

test('R11. A deleted readout comes back in its place', () => {
  const data = ['c', 'b', 'a'].reduce(
    (all, id) => addReadout(all, createReadout(id, 'now')),
    EMPTY,
  );
  const after = deleteReadout(data, 'b');
  expect(after.selectedId).toBe('c');
  const newer = addReadout(after, createReadout('new', 'now'));
  const back = restoreReadout(newer, data, 'b');
  expect(back.readouts.map(({ id }) => id)).toEqual(['new', 'a', 'b', 'c']);
  expect(back.selectedId).toBe('b');
});

test('R14. An import goes at the end, and can be taken out', () => {
  const data = addReadout(EMPTY, readoutOf());
  const after = addImported(data, [readoutOf(), readoutOf()], maker(), 'now');
  expect(after.readouts).toHaveLength(3);
  expect(after.readouts[0]).toBe(data.readouts[0]);
  expect(isSavedWork(after)).toBe(true);
  const ids = after.readouts.slice(1).map(({ id }) => id);
  expect(after.selectedId).toBe(ids[0]);
  expect(undoImport(after, data, ids)).toEqual(data);
});

test('R12. Only data in the shape of the spec is read', () => {
  const works = (parts) =>
    isSavedWork({ readouts: [readoutOf(parts)], selectedId: null });
  expect(isSavedWork(EMPTY)).toBe(true);
  expect(works()).toBe(true);
  const [fact] = factsOf(PROBLEM);
  for (const parts of [
    { title: 1 },
    { need: 'toString' },
    { facts: 'none' },
    { facts: [{ ...fact, kind: 'risk' }] },
    { facts: [{ ...fact, goesTo: '' }] },
    { facts: [fact, fact] },
  ]) {
    expect(works(parts)).toBe(false);
  }
  expect(isSavedWork({ cards: [] })).toBe(false);
  expect(isSavedWork(null)).toBe(false);
});

test('R12. Opening another readout is not a change to the work', () => {
  const data = { readouts: [readoutOf()], selectedId: null };
  expect(isSameWork(data, { ...data, selectedId: 'r1' })).toBe(true);
  const changed = [readoutOf({ asOf: 'later' })];
  expect(isSameWork(data, { ...data, readouts: changed })).toBe(false);
});

test('the words of a choice are read in any letter case', () => {
  expect(readChoice('kind', ' GOING  well ')).toEqual({ value: 'good' });
  expect(readChoice('kind', '')).toEqual({ value: '' });
  expect(readChoice('goesTo', 'Team')).toEqual({ value: 'team' });
  expect(readChoice('goesTo', 'team only')).toEqual({ value: 'team' });
  expect(readChoice('goesTo', '')).toEqual({ value: 'both' });
  expect(readChoice('need', 'decision')).toEqual({ value: 'decision' });
  expect(readChoice('need', 'Help with something')).toEqual({ value: 'help' });
  expect(readChoice('need', 'constructor').problem).toContain('is not');
  expect(readChoice('kind', 'Risk').problem).toBe(
    '"Risk" is not a kind. It can be "Problem", "Going well" or "Worth knowing".',
  );
});

test('AC-107: the samples are saved work, and show everything', () => {
  expect(isSavedWork(sample)).toBe(true);
  const { readouts } = sample;
  expect(readouts).toHaveLength(14);
  expect(new Set(readouts.map(readoutStatus))).toEqual(
    new Set(Object.values(STATUS)),
  );
  const facts = readouts.flatMap((readout) => readout.facts);
  const all = (key, from) => new Set(from.map((one) => one[key]));
  expect(all('kind', facts)).toEqual(new Set(['problem', 'good', 'know', '']));
  expect(all('goesTo', facts)).toEqual(new Set(['both', 'sponsor', 'team']));
  expect(all('need', readouts)).toEqual(
    new Set(['decision', 'help', 'nothing', '']),
  );
  expect(readouts.some((readout) => readout.facts.length >= 10)).toBe(true);
  // Each reason is there where it is asked for.
  const ready = readouts.filter((one) => readoutStatus(one) === STATUS.ready);
  expect(ready.some((one) => asksWhyNoProblem(one))).toBe(true);
  expect(ready.some((one) => asksWhyOneSided(one))).toBe(true);
});

describe('The list of readouts', () => {
  const data = {
    readouts: ['a', 'b', 'c'].map((id) => createReadout(id, 'then')),
    selectedId: 'a',
  };
  const [a, b, c] = data.readouts;

  test('another one can be opened, if it is there', () => {
    expect(selectReadout(data, 'b')).toEqual({ ...data, selectedId: 'b' });
    expect(selectReadout(data, 'x')).toBe(data);
  });

  test('a change is made to one, with the time', () => {
    const change = (readout) => renameReadout(readout, 'New name');
    expect(updateReadout(data, 'b', change, 'now')).toEqual({
      readouts: [a, { ...b, title: 'New name', updatedAt: 'now' }, c],
      selectedId: 'a',
    });
  });

  test('after the last one is deleted, the one above is open', () => {
    expect(deleteReadout(data, 'c')).toEqual({
      readouts: [a, b],
      selectedId: 'b',
    });
    expect(deleteReadout(data, 'x')).toBe(data);
    expect(deleteReadout({ readouts: [a], selectedId: 'a' }, 'a')).toEqual(
      EMPTY,
    );
  });

  test('one that is there does not come back twice', () => {
    expect(restoreReadout(data, data, 'b')).toBe(data);
  });

  test('undoing an import opens what was open before', () => {
    // Another one was opened after the import.
    const open = { ...data, selectedId: 'b' };
    expect(undoImport(open, data, ['c'])).toEqual({
      readouts: [a, b],
      selectedId: 'b',
    });
    const after = { ...data, selectedId: 'c' };
    const opens = (selectedId) =>
      undoImport(after, { ...data, selectedId }, ['c']).selectedId;
    expect(opens('b')).toBe('b');
    expect(opens('gone')).toBe('a');
    expect(undoImport(after, EMPTY, ['a', 'b', 'c'])).toEqual(EMPTY);
  });
});

test('R2. Spaces around a title do not count', () => {
  const title = (text) => renameReadout(readoutOf(), text).title;
  expect(title(` ${'x'.repeat(80)}`)).toBe('x'.repeat(80));
  expect(title(`${'x'.repeat(79)} y`)).toBe('x'.repeat(79));
});

test('R3. A new fact is empty, and a change leaves the other facts', () => {
  expect(newFact('n')).toEqual({
    id: 'n',
    text: '',
    kind: '',
    goesTo: 'both',
    sponsor: '',
    team: '',
  });
  const readout = readoutOf();
  const { facts } = updateFact(readout, 'f2', 'text', 'New');
  expect(facts[0]).toBe(readout.facts[0]);
  expect(facts[1].text).toBe('New');
});

test('R3. Meanings differ only if their words do', () => {
  const same = (sponsor, team) =>
    saysTheSame({ goesTo: 'both', sponsor, team });
  expect(same(' Pay  back ', 'pay back')).toBe(true);
  expect(same('It may be', 'It maybe')).toBe(false);
  expect(same(' ', ' ')).toBe(false);
});

test('R10. Every fact with something missing is a gap', () => {
  const labels = (...lines) =>
    countLabels(readoutOf({ facts: factsOf(...lines) })).map(
      ({ count, words }) => `${count} ${words}`,
    );
  // One has no kind, one has no meaning, and one has everything.
  const some = labels('A | | both | x | y', 'B | good', PROBLEM);
  expect(some[0]).toBe('3 facts');
  expect(some[1]).toBe('1 problem');
  expect(some.at(-1)).toBe('2 gaps');
  expect(labels(GOOD).at(-1)).toBe('1 gap');
  expect(labels(GOOD)[1]).toBe('0 problems');
});

test('R12. Damaged work is not opened', () => {
  const saved = (readouts, selectedId = null) =>
    isSavedWork({ readouts, selectedId });
  expect(saved([readoutOf()])).toBe(true);
  expect(saved([null])).toBe(false);
  expect(saved([readoutOf({ facts: [null] })])).toBe(false);
  expect(saved([readoutOf()], 5)).toBe(false);
  expect(isSavedWork({ readouts: [readoutOf()] })).toBe(false);
});

test('a choice that is not one is shown as typed, and cut when long', () => {
  const start = (text) => readChoice('kind', text).problem.split(' is not')[0];
  expect(start(' Risk ')).toBe('"Risk"');
  expect(start('Goingwell')).toBe('"Goingwell"');
  expect(start('x'.repeat(60))).toBe(`"${'x'.repeat(60)}"`);
  expect(start('x'.repeat(61))).toBe(`"${'x'.repeat(60)}..."`);
});
