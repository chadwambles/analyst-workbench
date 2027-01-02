import { describe, expect, test } from 'vitest';
import { viewOf } from './view.js';

const ASK = 'Write a page about tea.';
const blank = (text) => ' '.repeat(text.length);
const lines = (text) => '\n'.repeat(text.length);
const signs = (text) => '\u00a4'.repeat(text.length);

const sentencesIn = (prompt) => {
  const { sentences, sure } = viewOf(prompt);
  // Each one is where it says it is.
  for (const { from, to, text } of sentences)
    expect(sure.slice(from, to)).toBe(text);
  return sentences.map(({ text }) => text);
};

describe('R8: a sentence with an open gap says nothing yet', () => {
  // [in front, the sentence with the gap, behind]
  test.each([
    ['a whole prompt', '', 'Write for [say who].', ''],
    ['no period at the end', `${ASK} `, 'Write for [say who]', ''],
    ['a sentence behind it', `${ASK} `, 'Write for [say who].', ' Use a list.'],
    ['a question', `${ASK} `, 'Is it for [say who]?', ' Use a list.'],
    ['a line behind it', `${ASK}\n`, 'Write for [say who]', '\nUse a list.'],
    ['a period and a line', `${ASK}\n`, 'For [say who].', '\nUse a list.'],
    ['words after the gap', `${ASK}\n`, 'Use [say how many] lines.', ' Hi.'],
    ['words after it, and no period', '', 'Use [say how many] lines', ''],
    ['a number after it', `${ASK}\n`, 'Use [say it] or 3.5 pages.', ' Hi.'],
    ['two sentences in front', 'Hi! Use tea. ', 'For [say who].', ' Bye.'],
    ['a number in front', 'Use 3.5 pages. ', 'For 2.5 or [say it].', ' Bye.'],
    ['a capital letter', `${ASK}\n`, 'For [Say who].', ''],
    ['two gaps', `${ASK}\n`, 'For [say who] in [say how].', ' Bye.'],
  ])('%s', (_, front, gap, behind) => {
    const { own, sure, whole } = viewOf(front + gap + behind);
    const expected = front + blank(gap) + behind;
    expect(own).toBe(expected);
    expect(sure).toBe(expected);
    expect(whole).toBe(expected);
  });

  test('two gaps in two sentences', () => {
    const [first, second] = ['For [say who].', 'Use [say how many] lines.'];
    expect(viewOf(`${first} ${ASK} ${second}`).own).toBe(
      `${blank(first)} ${ASK} ${blank(second)}`,
    );
  });
});

describe('words between quotes are no instruction themselves', () => {
  test.each([
    ['Use "tea" here.', 'Use "\u00b7\u00b7\u00b7" here.'],
    ['Use \u201ctea\u201d here.', 'Use \u201c\u00b7\u00b7\u00b7\u201d here.'],
    ['Use `tea` here.', 'Use `\u00b7\u00b7\u00b7` here.'],
    ['Use "a" or "b".', 'Use "\u00b7" or "\u00b7".'],
  ])('%s', (prompt, sure) => {
    const view = viewOf(prompt);
    expect(view.sure).toBe(sure);
    expect(view.own).toBe(prompt);
    expect(view.whole).toBe(prompt);
  });
});

describe('sentences', () => {
  test.each([
    ['nothing', '', []],
    ['only spaces', '  \n ', []],
    ['one without an end', ' Use a list ', ['Use a list']],
    [
      'three ends',
      'Use a list. Why? Do it!',
      ['Use a list.', 'Why?', 'Do it!'],
    ],
    [
      'more signs at the end',
      'Really?! Use a list...',
      ['Really?!', 'Use a list...'],
    ],
    ['a period in a number', 'Use 3.5 pages. Hi.', ['Use 3.5 pages.', 'Hi.']],
    ['an end before a bracket', '(Use a list.) Hi.', ['(Use a list.', ') Hi.']],
    [
      'a short word',
      'Use tea, e.g. green tea. Hi.',
      ['Use tea, e.g. green tea.', 'Hi.'],
    ],
    [
      'a short word at the start',
      'E.g. green tea. Hi.',
      ['E.g. green tea.', 'Hi.'],
    ],
    [
      'a short word before the end',
      'Use tea. Add it, e.g. now.',
      ['Use tea.', 'Add it, e.g. now.'],
    ],
    ['one letter', 'Ask J. Doe. Hi.', ['Ask J. Doe.', 'Hi.']],
    ['a short word in capitals', 'Use tea vs. milk', ['Use tea vs. milk']],
    ['two lines', 'Use a list\nAdd a title', ['Use a list', 'Add a title']],
    [
      'an empty line',
      'Use a list\n\nAdd a title',
      ['Use a list', 'Add a title'],
    ],
    [
      'a line that goes on',
      'Use a list\nwith a title',
      ['Use a list\nwith a title'],
    ],
    [
      'a line that goes on in brackets',
      'Use a list\n(or two)',
      ['Use a list\n(or two)'],
    ],
    [
      'small letters after an empty line',
      'Use a list\n\nwith a title',
      ['Use a list', 'with a title'],
    ],
    [
      'a digit on the next line',
      'Use a list\n3 lines',
      ['Use a list', '3 lines'],
    ],
    ['a bullet on the next line', 'Use tea\n- hot', ['Use tea', '- hot']],
    [
      'a period and a line that goes on',
      'Use tea.\nand milk',
      ['Use tea.', 'and milk'],
    ],
    [
      'small letters two lines further',
      'Use tea\nX\nand milk',
      ['Use tea', 'X\nand milk'],
    ],
  ])('%s', (_, prompt, sentences) => {
    expect(sentencesIn(prompt)).toEqual(sentences);
  });
});

describe('R9: what the rules can see', () => {
  const view = (prompt) => {
    const { own, whole, hasMaterial, hasExample } = viewOf(prompt);
    return { own, whole, hasMaterial, hasExample };
  };
  const SALES = 'Sales went up.\n';

  test('only an instruction', () => {
    expect(view(ASK)).toEqual({
      own: ASK,
      whole: ASK,
      hasMaterial: false,
      hasExample: false,
    });
  });

  test.each(['<b>Write</b> a page.', 'Report:\n<b>Sales</b> went up.'])(
    'the whole prompt keeps %j',
    (prompt) => {
      expect(view(prompt).whole).toBe(prompt);
    },
  );

  test('a place is material, and neither text has its words', () => {
    const expected = `Summarize ${signs('{{report}}')} now.`;
    expect(view('Summarize {{report}} now.')).toEqual({
      own: expected,
      whole: expected,
      hasMaterial: true,
      hasExample: false,
    });
  });

  test('neither text has the material in a tag, or the tag', () => {
    const block = `<report>\n${SALES}</report>`;
    expect(view(`${ASK}\n${block}`)).toEqual({
      own: `${ASK}\n${lines(block)}`,
      whole: `${ASK}\n${lines(block)}`,
      hasMaterial: true,
      hasExample: false,
    });
  });

  test('material after a label has no mark, so the whole prompt keeps it', () => {
    const block = `Report:\n${SALES}`;
    expect(view(`${ASK}\n\n${block}`)).toEqual({
      own: `${ASK}\n\n${lines(block)}`,
      whole: `${ASK}\n\n${block}`,
      hasMaterial: true,
      hasExample: false,
    });
  });

  test('a bad example under a heading is never seen, and its heading is', () => {
    const heading = '## Bad example\n';
    expect(view(`${ASK}\n\n${heading}${SALES}`)).toEqual({
      own: `${ASK}\n\n${lines(heading + SALES)}`,
      whole: `${ASK}\n\n${heading}${lines(SALES)}`,
      hasMaterial: true,
      hasExample: false,
    });
  });

  test('an example is no instruction, and it is in the whole prompt', () => {
    const block = `## Example\n${SALES}`;
    expect(view(`${ASK}\n\n${block}`)).toEqual({
      own: `${ASK}\n\n${lines(block)}`,
      whole: `${ASK}\n\n${block}`,
      hasMaterial: false,
      hasExample: true,
    });
  });

  test.each([
    ['only signs', '...', false],
    ['only a digit', '7', true],
    ['only letters', 'tea', true],
  ])('an example of %s', (_, text, hasExample) => {
    expect(view(`${ASK}\n\nExample: ${text}`).hasExample).toBe(hasExample);
  });
});
