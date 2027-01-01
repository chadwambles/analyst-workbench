import { describe, expect, test } from 'vitest';
import { addTo, putMarks } from './add.js';
import { findingsIn } from './findings.js';

const WORDS = 'Write for new customers.';

const linesOf = (text) => text.split(/\r?\n/).map((line) => line.trim());
// The prompt with the words in it, as lines. They have to be there once, on a line of
// their own, with everything else as it was.
const added = (prompt, words = WORDS) => {
  const result = addTo(prompt, words);
  expect(result).toBeTypeOf('string');
  const lines = linesOf(result);
  const at = lines.indexOf(words);
  expect(lines.filter((line) => line === words)).toHaveLength(1);
  const rest = lines.filter((line, index) => index !== at && line !== '');
  expect(rest).toEqual(linesOf(prompt).filter((line) => line !== ''));
  return {
    before: lines.slice(0, at).filter(Boolean),
    after: lines.slice(at + 1).filter(Boolean),
  };
};

describe('R11: where the words go', () => {
  test.each([
    ['one line', 'Write a page about tea.', ['Write a page about tea.'], []],
    [
      'in front of the material in a tag',
      'Summarize it in 3 bullets.\n\n<report>\n{{report}}\n</report>',
      ['Summarize it in 3 bullets.'],
      ['<report>', '{{report}}', '</report>'],
    ],
    [
      'after the last instruction, which comes after the material',
      '<email>\nHi Anna\n</email>\n\nSummarize it in 3 bullets.',
      ['<email>', 'Hi Anna', '</email>', 'Summarize it in 3 bullets.'],
      [],
    ],
    [
      'in front of the line that names the material',
      'Summarize it in 3 bullets.\nHere is the report:\n\nSales went up in May.',
      ['Summarize it in 3 bullets.'],
      ['Here is the report:', 'Sales went up in May.'],
    ],
    [
      'in front of a code block with the material',
      'Explain this code.\n\n```js\nconst total = 1;\n```',
      null,
      ['```js', 'const total = 1;', '```'],
    ],
    [
      'not in the example',
      'Write a title for a poem about rain.\n\nExample:\nSales went up',
      ['Write a title for a poem about rain.'],
      ['Example:', 'Sales went up'],
    ],
  ])('AC-18: %s', (_, prompt, before, after) => {
    const result = added(prompt);
    if (before) {
      expect(result).toEqual({ before, after });
      return;
    }
    // "Explain this code." names the material, so they can go at both sides of it.
    expect(result.after.slice(-after.length)).toEqual(after);
  });

  test('AC-18: never between the lines of a list', () => {
    const list = ['- Use 3 headings', '- Add a title', '- Use plain words'];
    const { before } = added(
      `Write a page about tea.\n${list.join('\n')}\n\n<notes>\n{{notes}}\n</notes>`,
    );
    const inFront = before.filter((line) => list.includes(line));
    expect([0, list.length]).toContain(inFront.length);
    expect(before).not.toContain('<notes>');
  });

  test('AC-18: with Windows line breaks nothing else changes', () => {
    const { before, after } = added(
      'Summarize it in 3 bullets.\r\n\r\n<report>\r\nSales\r\n</report>',
    );
    expect(before).toEqual(['Summarize it in 3 bullets.']);
    expect(after).toEqual(['<report>', 'Sales', '</report>']);
  });

  test.each(['=1+1', '$& and $1', 'Café 🎉'])(
    'AC-18: %s goes in as it is',
    (words) => {
      added('Write a page about tea.', words);
    },
  );
});

// What a visitor would put in the gap, if there is one.
const CASES = [
  [
    1,
    'once',
    'You are an experienced tax lawyer.',
    'list the tax rules for a new café in 3 bullets',
  ],
  [
    1,
    'once',
    'Our company sells garden furniture in four countries.',
    'list 3 names for a new chair',
  ],
  [
    3,
    'again',
    'Write a short summary of the report for our board.\n\n<report>\n{{report}}\n</report>',
    'at most 80 words',
  ],
  [
    3,
    'again',
    'Write a friendly reply to the email.\n\n<email>\n{{email}}\n</email>',
    'first names and everyday words',
  ],
  [
    4,
    'again',
    'Write an article about electric bikes in 800 words.',
    'new customers',
  ],
  [
    4,
    'again',
    'Draft an announcement about our new opening hours in 100 words.',
    'people who visit our shop',
  ],
  [
    5,
    'again',
    'Explain what went wrong in the incident.\n\n<incident>\n{{incident}}\n</incident>',
    'a table with 3 columns',
  ],
  [
    5,
    'once',
    'What are the risks in the contract?\n\n<contract>\n{{contract}}\n</contract>',
    'a list of at most 5 bullets',
  ],
  [6, 'once', 'Summarize the report below.', 'Sales went up in May.'],
  [6, 'once', 'Proofread this article.', 'Tea is a drink from Asia.'],
  [
    7,
    'again',
    'Find the end date in the contract. Answer in one line.\n\n<contract>\n{{contract}}\n</contract>',
    'not found',
  ],
  [
    7,
    'again',
    'Compare the offers in a table.\n\n<offers>\n{{offers}}\n</offers>',
    'not found',
  ],
  [
    9,
    'again',
    'Explain the topic. No bullets.\n\n<topic>\n{{topic}}\n</topic>',
    'two full paragraphs',
  ],
  [
    9,
    'again',
    "Describe the product. Don't sound like a robot.\n\n<product>\n{{product}}\n</product>",
    'a colleague who explains it at lunch',
  ],
];
const GAP = /\[say[^\]]*\]/g;

const find = (nr, prompt, use) => {
  const finding = findingsIn({ prompt, use }).find((one) => one.nr === nr);
  expect(finding, `finding ${nr}`).toBeDefined();
  return finding;
};
const keysOf = (prompt, use) =>
  findingsIn({ prompt, use }).map(({ nr, words }) => `${nr}: ${words}`);

describe('the words that each finding adds', () => {
  test.each(CASES)(
    'AC-18, AC-20: filled in, %i is closed and nothing new is found (%s, %j)',
    (nr, use, prompt, filling) => {
      const before = keysOf(prompt, use);
      const { add } = find(nr, prompt, use);
      const after = addTo(
        prompt,
        add.replace(GAP, () => filling),
      );
      expect(after).toBeTypeOf('string');
      expect(
        findingsIn({ prompt: after, use }).filter((one) => one.nr === nr),
      ).toEqual([]);
      for (const key of keysOf(after, use)) expect(before).toContain(key);
    },
  );

  test.each(CASES)(
    'AC-19: %i stays while a gap is open, and goes without one (%s, %j)',
    (nr, use, prompt) => {
      const { add } = find(nr, prompt, use);
      const after = findingsIn({ prompt: addTo(prompt, add), use });
      const hasGap = add.search(GAP) > -1;
      expect(after.some((one) => one.nr === nr)).toBe(hasGap);
    },
  );

  test('AC-19: the words of the spec with an open gap close nothing', () => {
    const prompt = 'Write an article about electric bikes in 800 words.';
    const open = `${prompt}\nWrite for [say who will read it].`;
    expect(find(4, open, 'again').add).not.toBe('');
  });

  test.each([
    [6, 'Summarize the report below.', 'report'],
    [6, 'Translate the email below into French.', 'email'],
    [7, 'Find the end date in the contract.\n\n{{contract}}', 'contract'],
    [7, 'Find the total in the report.\n\n{{report}}', 'report'],
  ])('R11: %i has the name of the material in %j', (nr, prompt, name) => {
    expect(find(nr, prompt, 'again').add.toLowerCase()).toContain(name);
  });
});

describe('R11: marks around the material', () => {
  const TEXT = `${'The north grew faster than the south this year. '.repeat(8)}It was a good year.`;

  test.each([
    [
      'at the end',
      `Summarize the report below in 3 bullets.\n\n${TEXT}`,
      TEXT,
      'Summarize the report below in 3 bullets.',
    ],
    [
      'after a label, with an instruction behind it',
      `Report:\n${TEXT}\n\nSummarize the report above in 3 bullets.`,
      TEXT,
      'Summarize the report above in 3 bullets.',
    ],
    [
      'an email',
      `Write a reply in 3 sentences.\n\nFrom: Anna\nSubject: The launch\n\n${TEXT}`,
      `From: Anna\nSubject: The launch\n\n${TEXT}`,
      'Write a reply in 3 sentences.',
    ],
  ])('AC-18: %s', (_, prompt, material, ask) => {
    const before = keysOf(prompt, 'again');
    const result = putMarks(prompt, find(11, prompt, 'again'));

    const tags = [...result.matchAll(/<(\/?)([a-z][\w-]*)>/gi)];
    expect(tags.map(([, slash]) => slash)).toEqual(['', '/']);
    const [open, close] = tags;
    expect(close[2]).toBe(open[2]);
    // All of the material is between them, and the instruction is not.
    const inside = result.slice(open.index + open[0].length, close.index);
    expect(inside.trim()).toBe(material);
    expect(inside).not.toContain(ask);

    // Nothing else changed.
    const plain = (text) => text.replace(/\s+/g, ' ').trim();
    expect(plain(result.replace(open[0], ' ').replace(close[0], ' '))).toBe(
      plain(prompt),
    );

    // It closes the finding, and makes no new one.
    const after = findingsIn({ prompt: result, use: 'again' });
    expect(after.filter(({ nr }) => nr === 11)).toEqual([]);
    for (const key of keysOf(result, 'again')) expect(before).toContain(key);
  });
});
