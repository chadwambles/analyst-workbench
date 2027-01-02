import { describe, expect, test } from 'vitest';
import { addTo, gapIn, putMarks } from './add.js';

const WORDS = 'Write for new customers.';
const ASK = 'Write a page about tea.';

// | is where the words go.
const expectAt = (marked, space = ['', '\n']) => {
  const [before, after] = marked.split('|');
  const [front, behind] = space;
  const result = `${before}${front}${WORDS}${behind}${after}`;
  expect(addTo(before + after, WORDS)).toBe(result);
};
const expectAfter = (marked) => expectAt(marked, ['\n', '']);
const expectAfterSpace = (marked) => expectAt(marked, ['\n\n', '']);

describe('R11: the place is right after the last instruction', () => {
  test.each([
    ['one line', `${ASK}|`],
    ['two lines', `${ASK}\nUse 3 headings.|`],
    ['a line with only signs comes last', `${ASK}|\n...\n`],
    ['a line of digits comes last', `${ASK}\n2027|`],
    ['a heading comes first', `## Task\n\n${ASK}|`],
    [
      'three code marks in a heading',
      `## Notes with \`\`\` in them\n\n${ASK}|`,
    ],
    [
      'three code marks in a sentence',
      `${ASK} Put code between \`\`\` marks.|`,
    ],
    ['a line that starts with one code mark', `${ASK}\n\`tea\` is the word.|`],
    ['a line that starts with one wave', `${ASK}\n~5 sentences is fine.|`],
    [
      'a name between < and > in a sentence',
      `${ASK}\nUse <tea> in the title.|`,
    ],
    ['a sentence that starts with one', `${ASK}\n<tea> is the word.|`],
    ['a sentence that ends with one', `${ASK}\nThe word is <tea>|`],
    ['a place in the line', 'Summarize {{report}} in plain words|\n\n...'],
    ['a place at the end of the line', 'Summarize {{report}}|\n\n...'],
    ['words between quotes', 'Replace "client" by "customer".|'],
    ['quotes after the first word', 'Say:"Hello" to every customer.|'],
    ['a prompt that starts with one dash', '-5 degrees is cold. Explain why.|'],
    [
      'a prompt that starts with one equals sign',
      '=A1+B1 is wrong. Explain it.|',
    ],
    ['dashes further on', 'Explain what --- means.|'],
  ])('%s', (_, marked) => {
    expectAfter(marked);
  });

  test('after a code block when an instruction follows it', () => {
    expectAfter(
      'Use rhyme.\n\n```\nWrite a poem about rain.\n```\n\nUse 3 lines.|',
    );
  });

  test('after an instruction that stands above a closed tag', () => {
    expectAfter(`${ASK}|\n\n<Notes>\nGreen tea\n</notes>`);
  });

  test('with Windows line breaks', () => {
    expect(addTo('Summarize {{report}} well.\r\n\r\n...', WORDS)).toBe(
      `Summarize {{report}} well.\r\n${WORDS}\r\n\r\n...`,
    );
  });
});

describe('R11: words in front of a place are no instruction', () => {
  test.each([
    'Time: {{time}}',
    '  Time: {{time}}',
    '\tTime:\t{{time}}',
    'Time:{{time}}',
    'Time 2: {{time}}',
    '2: {{time}}',
    'X: {{time}}',
    'Start_time - local: {{time}}',
    `${'a'.repeat(40)}: {{time}}`,
  ])('not %j', (line) => {
    expectAfter(`${ASK}|\n${line}`);
  });

  test.each([
    'Plan it at this time: today or {{time}}',
    'Begin (if you can): {{time}}',
    'The time (local): {{time}}',
    `${'a'.repeat(41)}: {{time}}`,
  ])('but %j is one', (line) => {
    expectAfter(`${ASK}\n${line}|`);
  });

  test('only the line of the place itself', () => {
    expectAt(`${ASK}\n\n|Topics:\n- {{topic}}`);
  });

  test('after a place the words of the next line count again', () => {
    expectAt(`{{notes}}\n${ASK}\n\n|Use the words of:\n\n...`);
  });
});

describe('R11: in front of a line that names what comes after it', () => {
  test.each([
    ['a colon', `${ASK}\n|Use the words in these notes:`],
    ['spaces after the colon', `${ASK}\n|Use the words in these notes:  `],
    ['the first line', '|Use the words in these notes:'],
  ])('%s', (_, marked) => {
    expectAt(marked);
  });

  test('a colon in the middle of a line changes nothing', () => {
    expectAfter(`${ASK}\nDo two things: list the kinds, and name the best.|`);
  });
});

describe('R11: a list stays whole', () => {
  test.each([
    '- Use 3 headings',
    '* Use 3 headings',
    '+ Use 3 headings',
    '\u2022 Use 3 headings',
    '1. Use 3 headings',
    '12. Use 3 headings',
    '3) Use 3 headings',
    '  - Use 3 headings',
    '\t- Use 3 headings',
    '-\tUse 3 headings',
    '- Use these headings:',
  ])('an empty line comes between %j and the words', (line) => {
    expectAfterSpace(`${ASK}\n${line}|`);
  });

  test.each([
    '-5 degrees is cold',
    '12 names is enough',
    '1.5 pages is enough',
    '2027. That is the year',
    'Plan B. That is the title',
    'Use tea - or coffee',
  ])('%j is no list', (line) => {
    expectAfter(`${ASK}\n${line}|`);
  });

  test('words of two lines get an empty line in front', () => {
    expect(addTo(ASK, 'Use 3 headings.\nUse 2 lists.')).toBe(
      `${ASK}\n\nUse 3 headings.\nUse 2 lists.`,
    );
  });

  test('words of two lines get the line breaks of the prompt', () => {
    expect(addTo(`${ASK}\r\n...`, 'Use 3 headings.\nUse 2 lists.')).toBe(
      `${ASK}\r\n\r\nUse 3 headings.\r\nUse 2 lists.\r\n...`,
    );
  });
});

describe('R11: only "Copy" when nobody can tell where the instructions end', () => {
  test.each([
    ['nothing', ''],
    ['only signs', '...'],
    ['a text between quotes', '"Sales went up in May."'],
    ['a text between curly quotes', '\u201cSales went up in May.\u201d'],
    ['a text in a tag', '<report>\nSales went up in May.\n</report>'],
    ['a text in a code block', '```\nconst total = 1;\n```'],
    ['dashes in front of a tag', '---\n<report>\nSales\n</report>\n---'],
    ['equals signs in front of a tag', '===\n<report>\nSales\n</report>'],
    ['an empty line in front', '\n  "Sales went up in May."'],
    ['the task in a code block', '```\nWrite a poem about rain.\n```'],
    [
      'the last instruction in a code block',
      'Use rhyme.\n\n```\nWrite a poem about rain.\n```',
    ],
    [
      'the last instruction between waves',
      'Use rhyme.\n\n~~~\nWrite a poem about rain.\n~~~',
    ],
    [
      'a code block with spaces in front',
      'Use rhyme.\n\n  ```\n  Write a poem about rain.\n  ```',
    ],
    ['a code block that is never closed', `${ASK}\n\n\`\`\`\nconst total = 1;`],
    ['one with spaces in front', `${ASK}\n\n \t\`\`\`\nconst total = 1;`],
    ['one between waves', `${ASK}\n\n~~~\nconst total = 1;`],
    ['a tag that is never closed', `${ASK}\n\n<report>\nSales went up.`],
    ['one with spaces around it', `${ASK}\n\n \t<report> \t\nSales went up.`],
    ['one in capitals', `${ASK}\n\n<REPORT>\nSales went up.`],
  ])('%s', (_, prompt) => {
    expect(addTo(prompt, WORDS)).toBeNull();
  });
});

describe('R11: marks around the material', () => {
  const TEXT = 'Sales went up.\nThe north grew.';
  const put = (front, text, back, material) =>
    putMarks(front + text + back, {
      from: front.length,
      to: front.length + text.length,
      material,
    });

  test.each([
    ['report', 'report'],
    ['meeting notes', 'meeting_notes'],
    ['q3 - sales notes', 'q_sales_notes'],
    ['2027 report 2', 'report'],
    ['', 'text'],
    ['2027', 'text'],
    [undefined, 'text'],
  ])('for %j the tag is %s', (material, tag) => {
    expect(put(`${ASK}\n\n`, TEXT, '\n\nThe end.', material)).toBe(
      `${ASK}\n\n<${tag}>\n${TEXT}\n</${tag}>\n\nThe end.`,
    );
  });

  test.each([
    ['opened', 'Use <report> here.', 'report_'],
    ['closed', 'Use </report> here.', 'report_'],
    ['there two times', 'Use <report> and </report_> here.', 'report__'],
  ])('a tag that is already %s gets another name', (_, line, tag) => {
    expect(put(`${line}\n`, TEXT, '', 'report')).toBe(
      `${line}\n<${tag}>\n${TEXT}\n</${tag}>`,
    );
  });

  test.each([
    ['a request on the last line', 'Summarize it.'],
    ['one of 200 characters', `Summarize it ${'a'.repeat(187)}`],
  ])('%s stays outside', (_, ask) => {
    expect(put('', `${TEXT}\n${ask}`, '', 'report')).toBe(
      `<report>\n${TEXT}\n</report>\n${ask}`,
    );
  });

  test('also with words behind it', () => {
    expect(put('', `${TEXT}\nSummarize it.`, '\n\nThe end.', 'report')).toBe(
      `<report>\n${TEXT}\n</report>\nSummarize it.\n\nThe end.`,
    );
  });

  test('also with Windows line breaks', () => {
    expect(put('', 'Sales went up.\r\nSummarize it.', '', 'report')).toBe(
      '<report>\r\nSales went up.\r\n</report>\r\nSummarize it.',
    );
  });

  test.each([
    ['a request that is the only line', `${ASK}\n`, 'Summarize it.'],
    ['one of 201 characters', '', `${TEXT}\nSummarize it ${'a'.repeat(188)}`],
    ['a last line that asks for nothing', '', `${TEXT}\nThe south shrank.`],
    ['a request with nothing in front of it', '', '\nSummarize it.'],
    ['a line break at the end', '', `${TEXT}\nSummarize it.\n`],
  ])('%s stays inside', (_, front, text) => {
    expect(put(front, text, '', 'report')).toBe(
      `${front}<report>\n${text}\n</report>`,
    );
  });
});

describe('R11: the gap to fill in', () => {
  test.each([
    'Write for [say who will read it].',
    '[Say it] in one line.',
    'Report:\n[paste the report here]',
    'Use [tea] for [say who].',
  ])('in %j', (words) => {
    const prompt = `${ASK}\n${words}\nUse 3 headings.`;
    const { from, to } = gapIn(prompt, words);
    expect(prompt.slice(from, to)).toBe(
      words.match(/\[(?:say|paste)[^\]]*\]/i)[0],
    );
  });

  test('right at the start of the prompt', () => {
    expect(gapIn('[say who] reads it.', '[say who] reads it.')).toEqual({
      from: 0,
      to: 9,
    });
  });

  test('after words with Windows line breaks', () => {
    const prompt = `${ASK}\r\nFor [say who].\r\nUse a list.`;
    expect(gapIn(prompt, 'For [say who].\nUse a list.')).toEqual({
      from: prompt.indexOf('['),
      to: prompt.indexOf(']') + 1,
    });
  });

  test.each([
    ['the words are gone', ASK, 'Write for [say who].'],
    ['there is no gap in them', `${ASK}\n${WORDS}`, WORDS],
    ['another word is between brackets', 'Use [saying].', 'Use [saying].'],
    ['neither is there', ASK, WORDS],
  ])('none when %s', (_, prompt, words) => {
    expect(gapIn(prompt, words)).toBeNull();
  });
});
