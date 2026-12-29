import { describe, expect, test } from 'vitest';
import { closedInBackup, fromCsv, fromText, readBackup } from './in.js';
import { csvRows, toMarkdown } from './out.js';
import { savedSheet } from './saved.js';
import { notes } from './testSheet.js';
import { createItem, isSavedWork, newRow, withNewParts } from './work.js';

// Notes that can be typed or drawn, where drawn ones are not open. "open" has both.
const field = {
  name: 'made by',
  choices: { typed: 'Typing' },
  start: 'typed',
};
const WHY = 'This is a drawing.';
const typed = {
  ...notes,
  saysRow: true,
  closed: {
    isIn: ({ kind }) => kind === 'drawn',
    why: WHY,
    inBackup: (number) => `${number} drawn.`,
    field,
    says: ['Drawing', 'drawn'],
    headings: ['shapes'],
    columns: ['caption', 'shape'],
    drop: { kind: 'typed', caption: '', shapes: '' },
  },
};
const open = {
  ...notes,
  fields: {
    kind: {
      ...field,
      choices: { typed: 'Typing', drawn: 'Drawing' },
      isNew: true,
    },
    caption: { name: 'caption', limit: 20, isNew: true },
  },
  tables: {
    ...notes.tables,
    shapes: {
      item: 'shape',
      items: 'shapes',
      limit: 5,
      isNew: true,
      parts: { shape: { name: 'shape', limit: 20 } },
    },
  },
};
const make = (sheet, title, parts = {}) => ({
  ...createItem(sheet, title, 'now'),
  title,
  lines: [newRow(sheet, 'lines', `${title}-1`, { text: 'Milk' })],
  ...parts,
});
const DRAWN = make(open, 'Map', {
  kind: 'drawn',
  caption: 'Here',
  shapes: [newRow(open, 'shapes', 's1', { shape: 'Box' })],
});
const found = (read) =>
  read.found.map(({ title, problem }) => [title, problem ?? null]);
const problemOf = (text) => fromCsv(typed, text).found[0].problem ?? null;

describe('a file with a kind that is not open', () => {
  test('a CSV names it, and has the others', () => {
    const read = fromCsv(
      typed,
      'note,made by,row,text,caption,shape\nList,Typing,line 1,Milk,,\nMap,Drawing,,,Here,\nMap,,shape 1,,,Box\n',
    );
    expect(found(read)).toEqual([
      ['List', null],
      ['Map', WHY],
    ]);
    expect(read.unused).toEqual([]);
    expect(read.found[0].value.lines[0].text).toBe('Milk');
  });

  test('it shows by its word in any letter case, or by what only it has', () => {
    expect(problemOf('note,made by\nA,DRAWN\n')).toBe(WHY);
    expect(problemOf('note,shape\nA,Box\n')).toBe(WHY);
    expect(problemOf('note,caption\nA,\n')).toBeNull();
    expect(problemOf('note,made by\nA,typing\n')).toBeNull();
    expect(problemOf('note,made by,text\nA,,Milk\nA,Drawing,Eggs\n')).toBe(WHY);
    expect(problemOf('note,made by\nA,Magic\n')).toBe(
      '"Magic" is not known for "Made by". It can be "Typing".',
    );
  });

  test('one row or line that only it has is enough', () => {
    expect(problemOf('note,text,caption\nA,Milk,\nA,Eggs,Here\n')).toBe(WHY);
    const wrong = (text) => found(fromText(typed, text));
    expect(wrong('## A\n\n- **Caption:** Here\n')).toEqual([['A', WHY]]);
    expect(wrong('## A\n\n- **Caption:**\n- **Made by:** Typing\n')).toEqual([
      ['A', null],
    ]);
  });

  test('its headings can have spaces around them, and need three signs', () => {
    const titles = (heading) =>
      fromText(
        typed,
        `## A\n\n- **Made by:** Drawing\n\n${heading}\n\n1. Box\n\n## B\n\n- **Made by:** Typing\n`,
      ).found.map(({ title }) => title);
    for (const one of ['### Shapes', '  ###  Shapes ', '#### Shapes']) {
      expect(titles(one)).toEqual(['A', 'B']);
    }
    expect(titles('## Shapes')).toContain('Shapes');
    expect(titles('### Colors')).not.toEqual(['A', 'B']);
  });

  test('one without a title is named as any other', () => {
    const [{ title, problem }] = fromCsv(
      typed,
      'note,made by\n,Drawing\n',
    ).found;
    expect(problem).toBe(WHY);
    expect(title).toBe(fromCsv(typed, 'note,text\n,Milk\n').found[0].title);
  });

  test('a comma without quotes is the first thing to say', () => {
    expect(problemOf('note,text,caption\nA,Milk, eggs, tea\n')).toMatch(
      /quotes/,
    );
  });

  test('a tool without one still names those columns', () => {
    expect(fromCsv(notes, 'note,caption\nA,Here\n').unused).toEqual([
      'caption',
    ]);
  });

  test('Markdown names it, with its own headings', () => {
    const text = [make(open, 'List'), DRAWN, make(open, 'Last')]
      .map((item) => toMarkdown(open, item))
      .join('\n');
    expect(text).toContain('### Shapes');
    expect(found(fromText(typed, text))).toEqual([
      ['List', null],
      ['Map', WHY],
      ['Last', null],
    ]);
  });
});

test('the CSV says which line, also with one table', () => {
  const rows = (sheet) =>
    csvRows(sheet, { notes: [make(sheet, 'A')] }).map(({ row }) => row);
  expect([rows(typed), rows(notes)]).toEqual([['line 1'], [1]]);
});

describe('a backup and saved work', () => {
  const work = (...all) => ({ notes: all, selectedId: null });
  const read = (sheet, ...all) =>
    readBackup(sheet, JSON.stringify(work(...all)));

  test('one with that kind is refused, with how many there are', () => {
    const text = JSON.stringify(work(DRAWN, make(open, 'A'), DRAWN));
    expect(readBackup(typed, text)).toBeNull();
    expect(closedInBackup(typed, text)).toBe('2 drawn.');
    expect(closedInBackup(notes, text)).toBeNull();
    for (const other of ['{', 'null', '{"notes":[null]}', '{"notes":3}']) {
      expect(closedInBackup(typed, other)).toBeNull();
    }
    expect(isSavedWork(typed, work(make(typed, 'A')))).toBe(true);
    expect(
      isSavedWork(typed, work({ ...make(typed, 'A'), kind: 'drawn' })),
    ).toBe(false);
  });

  test('what is empty goes, and comes back where both are open', () => {
    const both = make(open, 'A');
    const one = make(typed, 'A');
    expect(read(typed, both).notes).toEqual([one]);
    expect(read(open, one).notes).toEqual([both]);
    expect(withNewParts(open, work(DRAWN))).toEqual(work(DRAWN));
  });

  test('what is not empty stays', () => {
    const [kept] = withNewParts(
      typed,
      work(make(open, 'A', { caption: 'typed', shapes: DRAWN.shapes })),
    ).notes;
    // With the word for its kind, or the next visit could take it for a drawing.
    expect(kept).toMatchObject({
      kind: 'typed',
      caption: 'typed',
      shapes: DRAWN.shapes,
    });
  });

  test('odd data and other tools are left as they are', () => {
    for (const data of [null, {}, { notes: 3 }, work(make(notes, 'A'))]) {
      expect(withNewParts(notes, data)).toBe(data);
    }
    expect(withNewParts(typed, work(null, DRAWN))).toEqual(work(null, DRAWN));
    expect(withNewParts(open, work(null))).toEqual(work(null));
    expect(savedSheet(typed).closed).toBe(typed.closed);
  });
});
