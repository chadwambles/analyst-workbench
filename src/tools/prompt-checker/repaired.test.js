// What the breaker, the beginner and the privacy check of milestone 81 found.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { addTo, putMarks } from './add.js';
import { findingsIn } from './findings.js';
import { csvRows, toMarkdown } from '../../lib/sheet/out.js';
import {
  findingsOf,
  setReason,
  sheet,
  wasFound,
  withoutOldReasons,
} from './logic.js';

const itemOf = (parts) => ({
  ...createItem(sheet, 'p', '2027-01-01T09:00:00.000Z'),
  title: 'Refund',
  use: 'again',
  ...parts,
});
const keep = (item, id, why) =>
  setReason(
    item,
    findingsOf(item).find((found) => found.id === id),
    why,
  );
const idsOf = (prompt) =>
  findingsIn({ prompt, use: 'again' }).map(({ id }) => id);

describe('the words of a reason go when they are taken out of the prompt', () => {
  const PASSWORD = 'Write a reply of 50 words. password: Kestrel!88';
  const before = keep(itemOf({ prompt: PASSWORD }), 'private', 'test account');
  const after = { ...before, prompt: 'Write a reply of 50 words.' };

  test('from the prompt that is saved', () => {
    expect(before.keeps).toHaveLength(1);
    expect(withoutOldReasons(before)).toBe(before);
    expect(JSON.stringify(withoutOldReasons(after))).not.toContain('Kestrel');
  });
  test('from the Markdown and the CSV', () => {
    expect(toMarkdown(sheet, before)).toContain('Kestrel');
    expect(toMarkdown(sheet, after)).not.toContain('Kestrel');
    const rows = csvRows(sheet, { prompts: [after], selectedId: null });
    expect(JSON.stringify(rows)).not.toContain('Kestrel');
  });
  test('and another answer to what it is for drops none', () => {
    const item = keep(
      itemOf({
        prompt: 'Write an engaging text about shifts.\nAnswer in 50 words.',
      }),
      'vague',
      'we know',
    );
    expect(item.keeps).toHaveLength(1);
    for (const use of ['', 'once', 'again'])
      expect(withoutOldReasons({ ...item, use }).keeps).toHaveLength(1);
  });
});

describe('the copy has nothing private, however it is written', () => {
  const FILLER =
    'The gates at the quay were closed when the driver came, so the boxes went back to the yard and nobody could say when they would leave again. '.repeat(
      4,
    );
  test.each([
    ['IBAN: GB82\u00a0WEST\u00a01234\u00a05698\u00a07654\u00a032', '5698'],
    ['Card 4111 1111\n1111 1111', '4111'],
    ['Password:\nKestrel!88', 'Kestrel'],
    ['Password:\u00a0Kestrel!88', 'Kestrel'],
    ['**Password:** Kestrel!88', 'Kestrel'],
    ['**Password**: Kestrel!88', 'Kestrel'],
    ['password: Kestrel!88 and later password: Kestrel!88Quill#77', 'Quill'],
    ['zelda.o\u2019quill@brightfen.net', 'zelda'],
  ])('%j', (line, secret) => {
    const prompt = `Summarize the email below in 3 bullets.\n\nFrom: Zelda\nSubject: refund\n${line}\n${FILLER}`;
    const { text } = wasFound(itemOf({ prompt }));
    expect(text).toContain("Material that isn't marked");
    expect(text).not.toContain(secret);
    // Nothing of the email itself.
    expect(text).not.toContain('gates');
    expect(text).toMatch(/Material that isn't marked: [\d,]+ characters/);
  });

  test('also not in a title or a reason, in any letter case', () => {
    const prompt =
      'Write a reply. Keep it friendly. The password is Kestrel!88';
    const item = keep(itemOf({ prompt }), 'vague', 'as in KESTREL!88');
    const { text } = wasFound({ ...item, title: 'Kestrel!88 reset' });
    expect(text).not.toMatch(/kestrel/i);
    expect(text).toContain('What was found in "(a password) reset"');
  });

  test('a word such as "required" is no password', () => {
    const prompt = 'Write a friendly reply. The password is required.';
    const { text } = wasFound({
      ...itemOf({ prompt }),
      title: 'What is required',
    });
    expect(text).toContain('What is required');
  });

  test('the line says so when what to add has words of the prompt', () => {
    const { text, line } = wasFound(
      itemOf({
        prompt:
          'Extract the dates from the project kestrel quillfeather.\n<project_kestrel>\nabc def\n</project_kestrel>',
      }),
    );
    if (text.includes('kestrel'))
      expect(line).toBe(
        'The copy has the words of your prompt that were found.',
      );
  });
});

describe("words are never added where they don't belong", () => {
  test.each([
    'Write a short text about shifts. Use this layout:\n\n```\nTitle\nBody',
    'Write a short text about shifts.\n<report>\nToo short to tell',
  ])('not in what is never closed: %j', (prompt) => {
    expect(addTo(prompt, 'Short means 50 words.')).toBe(null);
  });

  test('a request on the last line stays outside the marks', () => {
    const email = `From: Anna\nSubject: Late order\n\n${'The order was late again and nobody called. '.repeat(10).trim()}`;
    const prompt = `Compare the email below.\n\n${email}\nFind what is missing in the email.`;
    const at = prompt.indexOf('From');
    expect(
      putMarks(prompt, { from: at, to: prompt.length, material: 'email' }),
    ).toBe(
      `Compare the email below.\n\n<email>\n${email}\n</email>\nFind what is missing in the email.`,
    );
  });
});

describe('what a beginner ran into', () => {
  test("in detail, but in one sentence, don't go together", () => {
    const prompt =
      'Summarize the complaints in detail but keep it to one sentence per complaint.\n<complaints>\nLate bus\n</complaints>';
    const clash = findingsIn({ prompt, use: 'again' }).find(
      ({ id }) => id === 'clash',
    );
    expect([clash.words, clash.other.words]).toEqual([
      'in detail',
      'one sentence',
    ]);
  });
  test.each([
    'Explain in detail, but start with one sentence that sums it up.',
    'Explain the plan in detail. Keep the title to one sentence.',
  ])('but these do: %s', (prompt) => {
    expect(idsOf(prompt)).not.toContain('clash');
  });
  test('a text after its name and a colon is there', () => {
    expect(
      idsOf(
        'Summarize these complaints in 3 bullets for the board.\nComplaints: the bus was late on Monday',
      ),
    ).not.toContain('absent');
    expect(
      idsOf(
        'Summarize the complaints below in 3 bullets for the board.\nComplaints:',
      ),
    ).toContain('absent');
  });
});
