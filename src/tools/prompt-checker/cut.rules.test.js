import { describe, expect, test } from 'vitest';
import { cut, isEnglish, textIn } from './cut.js';

const SALES = 'Sales went up in May.';
const NORTH = 'The north grew faster than the south.';
const ASK = 'Use plain words.';
const BOARD = 'The board reads it.';
const LONG = `${NORTH} ${SALES} ${NORTH} ${SALES}`;

// A prompt in its parts, with a | between two. In front of each is what it is: I is
// instructions, X a mark, E an example, P(name) a place, M(name) material, and M*(name)
// material with marks around it. A name that is left out is empty.
const KINDS = {
  I: 'instructions',
  X: 'mark',
  E: 'example',
  P: 'place',
  M: 'material',
};
const expectParts = (marked) => {
  const expected = marked.split('|').map((piece) => {
    const [, sign, star, name = '', text] =
      /^([IXEPM])(\*?)(?:\(([^)]*)\))? ([^]*)$/.exec(piece);
    return { kind: KINDS[sign], name, isMarked: star === '*', text };
  });
  const prompt = expected.map(({ text }) => text).join('');
  const parts = cut(prompt).map(({ from, to, ...part }) => ({
    ...part,
    text: prompt.slice(from, to),
  }));
  expect(parts).toEqual(expected);
};

describe('R8: what a name says about the words after it', () => {
  test.each([
    [
      'two signs in a tag',
      `I ${ASK}\n|X <meeting__notes>|M*(meeting notes) \n${SALES}\n|X </meeting__notes>`,
    ],
    [
      'a number at the end of a tag',
      `I ${ASK}\n|X <notes-12>|M*(notes) \n${SALES}\n|X </notes-12>`,
    ],
    [
      'a number that is part of a word',
      `I ${ASK}\n|X <q3>|M*(q3) \n${SALES}\n|X </q3>`,
    ],
    [
      'a number in the middle',
      `I ${ASK}\n|X <report_2_final>|M*(report 2 final) \n${SALES}\n|X </report_2_final>`,
    ],
    [
      'a bad example in a tag',
      `I ${ASK}\n|X <bad_example>|M*(bad example) \n${SALES}\n|X </bad_example>`,
    ],
    [
      'a label that says bad example',
      `I ${ASK}\n\n|X Bad example:|M*(example)  ${SALES}`,
    ],
    ['a label that says wrong', `I ${ASK}\n\n|X Wrong:|M*(example)  ${SALES}`],
    [
      'a label that ends with wrong',
      `I ${ASK}\nThe things that went wrong: ${SALES}`,
    ],
    ['a label that starts with before', `I ${ASK}\nBefore the start: ${SALES}`],
    [
      'a text of four words',
      `I ${ASK}\n\n|X Big north sales report:|M(big north sales report)  ${SALES}`,
    ],
    ['a text of five words', `I ${ASK}\nBig new north sales report: ${SALES}`],
    [
      'a request with "a" that ends like a label',
      `I ${ASK}\nSummarize a report: ${SALES}`,
    ],
    [
      '"input" as the last word',
      `I ${ASK}\n\n|X User input:|M(user input)  ${SALES}`,
    ],
    ['"question" as the last word', `I ${ASK}\nMain question: ${SALES}`],
    ['"question" as the first word', `I ${ASK}\nQuestion one: ${SALES}`],
    ['an input by itself', `I ${ASK}\n\n|X Input:|M(input)  ${SALES}`],
    [
      'a question by itself',
      `I ${ASK}\n\n|X Question:|I  Why did sales go up?`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: the name of a place', () => {
  test.each([
    [
      '[paste report  here]',
      'I Summarize |P(report) [paste report  here]|I  now.',
    ],
    [
      '[paste the email here]',
      'I Summarize |P(email) [paste the email here]|I  now.',
    ],
    [
      '[Insert  your own notes below]',
      'I Summarize |P(own notes) [Insert  your own notes below]|I  now.',
    ],
    [
      '[paste my text in here]',
      'I Summarize |P(text) [paste my text in here]|I  now.',
    ],
    ['{{the_report}}', 'I Summarize |P(report) {{the_report}}|I  now.'],
    ['{{ report }}', 'I Summarize |P(report) {{ report }}|I  now.'],
    [
      '{meeting notes}',
      'I Summarize |P(meeting notes) {meeting notes}|I  now.',
    ],
    [
      '[NOTES FOR THE TEAM]',
      'I Summarize |P(notes for the team) [NOTES FOR THE TEAM]|I  now.',
    ],
    [
      '[paste the text here to check]',
      'I Summarize |P(text here to check) [paste the text here to check]|I  now.',
    ],
    ['<the report  here>', 'I Summarize |P(report) <the report  here>|I  now.'],
    ['<put a review>', 'I Summarize |P(review) <put a review>|I  now.'],
    ['<<REPORT>>', 'I Summarize |P(report) <<REPORT>>|I  now.'],
    ['${sales.report}', 'I Summarize |P(sales.report) ${sales.report}|I  now.'],
    ['$SALES_REPORT', 'I Summarize |P(sales report) $SALES_REPORT|I  now.'],
    ['{{report_2}}', 'I Summarize |P(report) {{report_2}}|I  now.'],
    [
      'two places that touch',
      'I Summarize |P(report) {{report}}|P(notes) {{notes}}',
    ],
    ['only a verb between brackets', 'I Press [add] or [put ] or [Your].'],
    [
      'a place in an example',
      `I ${ASK}\n\n|X Example:|E  Hi {{name}}, thanks.`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: tags', () => {
  test.each([
    [
      'one with spaces in front, and the same tag in it',
      `I ${ASK}\n  |X <report>|M*(report) \n${SALES}\n<report>\n${NORTH}\n|X </report>`,
    ],
    [
      'one with only a space behind another',
      `I ${ASK}\n|X <notes>|M*(notes) \n${SALES}\n|X </notes>|I \n|X <report>|M*(report)  |X </report>|I \n${BOARD}`,
    ],
    [
      'one with the same tag in it',
      `I ${ASK}\n|X <report>|M*(report) \n${SALES}\n<report>\n${NORTH}\n|X </report>`,
    ],
    [
      'the same with spaces in front',
      `I ${ASK}\n|X <report>|M*(report) \n${SALES}\n  <report>\n${NORTH}\n|X </report>`,
    ],
    [
      'two with the same name',
      `X <report>|M*(report) \n${SALES}\n|X </report>|I \n${ASK}\n|X <report>|M*(report) \n${NORTH}\n|X </report>`,
    ],
    [
      'one in a sentence',
      `I Shorten |X <report>|M*(report) ${SALES}|X </report>|I  now.`,
    ],
    [
      'one that is named in front of it',
      `I Use the text in <report> only.\n\n|X <report>|M*(report) \n${SALES}\n|X </report>`,
    ],
    [
      'an empty one behind another',
      `I ${ASK}\n|X <notes>|M*(notes) \n${SALES}\n|X </notes>|I \n|X <report>|X </report>|I \n${BOARD}`,
    ],
    [
      'an end without a start',
      `I ${ASK} </report>\n|X <report>|M*(report) \n${SALES}\n|X </report>`,
    ],
    [
      'one line that starts with "and"',
      `I ${ASK} |X <report>|M*(report) and ${SALES}|X </report>`,
    ],
    [
      'one line that ends with "and"',
      `I ${ASK} |X <report>|M*(report) ${SALES} and|X </report>`,
    ],
    [
      '"and" on a line of its own',
      `I ${ASK}\n|X <report>|M*(report) \nand\n|X </report>`,
    ],
    [
      'names of tags behind a block',
      `I ${ASK}\n|X <notes>|M*(notes) \n${SALES}\n|X </notes>|I \nPut it between <answer> and </answer>.\n${BOARD}`,
    ],
    [
      'places in it',
      `I ${ASK}\n|X <report>|M*(report) \nFrom |P(name) {{name}}|M*(report) :\n${SALES}\n|X </report>`,
    ],
    [
      'rules in it',
      `X <rules>|I \n${ASK}\n|X </rules>|I \n|X <report>|M*(report) \n${SALES}\n|X </report>`,
    ],
    ['only a tag and a line break', `I <report>\n${SALES}\n</report>\n`],
    ['signs around a tag', `I ...\n<report>\n${SALES}\n</report>`],
    [
      'one digit in front of a tag',
      `I 7\n|X <report>|M*(report) \n${SALES}\n|X </report>`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: names of tags are no block', () => {
  test.each([
    [
      '" and " between them',
      `I Put it between <answer> and </answer>.\n${BOARD}`,
    ],
    [
      '" to " between them',
      `I Put it between <answer> to </answer>.\n${BOARD}`,
    ],
    ['", " between them', `I Put it between <answer>, </answer>.\n${BOARD}`],
    ['"/" between them', `I Put it between <answer>/</answer>.\n${BOARD}`],
    ['" / " between them', `I Put it between <answer> / </answer>.\n${BOARD}`],
    ['"..." between them', `I Put it between <answer>...</answer>.\n${BOARD}`],
    [
      '" … " between them',
      `I Put it between <answer> \u2026 </answer>.\n${BOARD}`,
    ],
    ['"" between them', `I Put it between <answer></answer>.\n${BOARD}`],
    ['"  " between them', `I Put it between <answer>  </answer>.\n${BOARD}`],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: an example in a tag', () => {
  test.each([
    [
      'with an input and an output',
      `I ${ASK}\n|X <example>|E \nThis is one.\n|X Input:|M*(input)  Great phone\n|X Output:|E  good\n|X </example>`,
    ],
    [
      'with an input that has a place',
      `I ${ASK}\n|X <example>|E \n|X Input:|M*(input)  Great |P(phone) {{phone}}|M*(input) \n|X Answer:|E  good\n|X </example>`,
    ],
    [
      'with an email as the input',
      `I ${ASK}\n|X <example>|E \n|X Email:|M*(input)  ${SALES}\n|X Answer:|E  good\n|X </example>`,
    ],
    [
      'with only an input',
      `I ${ASK}\n|X <example>|E \nInput: Great phone\n|X </example>`,
    ],
    [
      'with only an output',
      `I ${ASK}\n|X <example>|E \nOutput: good\n|X </example>`,
    ],
    [
      'with a code block',
      `I ${ASK}\n|X <example>|E \n|X \`\`\`\n|E good\n|X \`\`\`\n|X </example>`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: headings', () => {
  test.each([
    [
      'a request that names nothing, and a text between quotes',
      `I ## Translate to Dutch\n\n|M* "${SALES}"`,
    ],
    [
      'with Windows line breaks',
      `X ## Report\r\n|M*(report) ${SALES}\r\n|X ## Task\r\n|I ${ASK}`,
    ],
    [
      'a word for a text that is also a verb',
      `I ${ASK}\n\n|X ## Review\n|M*(review) ${SALES}`,
    ],
    [
      'two of those',
      `I ${ASK}\n\n|X ## Review notes\n|M*(review notes) ${SALES}`,
    ],
    ['one verb', `X ## Summarize\n|I ${ASK}`],
    ['two words that ask', `I ## Translate  it\n${ASK}`],
    ['a request with "the"', `I ## Check the report\n${ASK}`],
    ['a request with "a"', `I ${ASK}\n\n## Write a report\n${BOARD}`],
    ['words that say nothing', `X ## The plan for May\n|I ${ASK}`],
    [
      'a request that names a text',
      `I ## Summarize the report below\n\n|M(report) ${LONG}`,
    ],
    [
      'a request that names it without a name',
      `I ## Summarize this\n\n|M ${LONG}`,
    ],
    ['a request that names nothing', `I ## Translate to Dutch\n\n${LONG}`],
    [
      'a request behind material',
      `X ## Report\n|M*(report) ${SALES}\n\n|I ## Translate to Dutch\n${BOARD}`,
    ],
    [
      'any heading behind material',
      `X ## Report\n|M*(report) ${SALES}\n\n|X ## The plan for May\n|I ${BOARD}`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: an email by its first lines', () => {
  test.each([
    [
      'From and Subject',
      `I Write a reply.\n\n|M(email) From: Anna\nSubject: Sales\n\n${SALES}\n\n${BOARD}\n\nBye`,
    ],
    [
      'right under an instruction',
      `I Write a reply.\n|M(email) From: Anna\nTo: Ben\n\n${SALES}`,
    ],
    [
      'more spaces',
      `I Write a reply.\n\n|M(email)   From:  Anna\n  Sent: May\n\n${SALES}`,
    ],
    [
      'no space',
      `I Write a reply.\n\n|M(email) From:Anna\nDate:May\n\n${SALES}`,
    ],
    [
      'Subject on the fifth line',
      `I Write a reply.\n\n|M(email) From: Anna\nA\nB\nC\nCc: Ben\n\n${SALES}`,
    ],
    [
      'Subject on the sixth line is none',
      'I Write a reply.\n\nFrom: Anna\nA\nB\nC\nD\nSubject: Sales',
    ],
    [
      'From without a name is none',
      'I Write a reply.\n\nFrom:\nSubject: Sales',
    ],
    [
      'From further on is none',
      'I Write a reply.\n\nA letter From: Anna\nSubject: Sales',
    ],
    [
      'From in a word is none',
      'I Write a reply.\n\nNotFrom: Anna\nSubject: Sales',
    ],
    [
      'Subject further on is none',
      'I Write a reply.\n\nFrom: May to June\nUse the word Subject: in it',
    ],
    [
      'a word that ends with To is none',
      'I Write a reply.\n\nFrom: May to June\nReplyTo: Ben',
    ],
    [
      'an email in a report',
      `I ${ASK}\n\n|X Report:|M(report) \n${SALES}\nFrom: Anna\nSubject: Sales\n\n${BOARD}`,
    ],
    [
      'an email in a report after an empty line',
      `I ${ASK}\n\n|X Report:|M(report) \n${SALES}\n\nFrom: Anna\nSubject: Sales\n\n${BOARD}`,
    ],
    [
      'a request behind it',
      `M(email) From: Anna\nSubject: Sales\n\n${SALES}\n\n|I Summarize the email above.`,
    ],
    [
      'a request behind one under an instruction',
      `I Write a reply.\n|M(email) From: Anna\nSubject: Sales\n\n${SALES}\n\n|I Summarize the email above.`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: code blocks', () => {
  test.each([
    [
      'with labels in it, that nothing names',
      `I ${ASK}\n\n|X \`\`\`\n|X Task:|I  ${BOARD}\n|X Report:|M(report)  ${SALES}\n|X \`\`\``,
    ],
    ['on the first line', `X \`\`\`\n|I const a = 1;\n|X \`\`\`\n|I ${ASK}`],
    [
      'after a label',
      `X Code:|M(code) \n|X \`\`\`\n|M*(code) const a = 1;\n|X \`\`\`\n|I ${BOARD}`,
    ],
    [
      'in material',
      `I ${ASK}\n\n|X Email:|M(email) \n${SALES}\n|X \`\`\`\n|M*(email) const a = 1;\n|X \`\`\`\n|M(email) ${BOARD}`,
    ],
    [
      'in an example',
      `I ${ASK}\n\n|X Example:|E \n|X \`\`\`\n|E good\n|X \`\`\`\n|I ${BOARD}`,
    ],
    [
      'further on in an example',
      `I ${ASK}\n\n|X Example:|E \nfine\n|X \`\`\`\n|E good\n|X \`\`\`\n|E ${BOARD}`,
    ],
    [
      'that an instruction names',
      `I Explain this code.\n\n|X \`\`\`\n|M*(code) const a = 1;\n|X \`\`\`\n|I \n${LONG}`,
    ],
    [
      'that nothing names',
      `I ${ASK}\n\n|X \`\`\`\n|I ${SALES}\n|X \`\`\`\n|I ${BOARD}`,
    ],
    [
      'with a place',
      'I Explain this code.\n|X ```\n|P(code) {{code}}|M*(code) \n|X ```',
    ],
    [
      'two, and one is named',
      `I Explain this code.\n|X \`\`\`\n|M*(code) a\n|X \`\`\`\n|I ${ASK}\n|X \`\`\`\n|I b\n|X \`\`\``,
    ],
    ['never closed', `I ${ASK}\n\`\`\`\n${SALES}`],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: three quotes', () => {
  test.each([
    [
      'with words behind the last three',
      `I ${ASK}\n|X """|M* \n${SALES}\n|X """ is the text.\n|I ${BOARD}`,
    ],
    [
      'on one line',
      `I Translate this text.\n\n|X """|M*(text) ${SALES}|X """\n|I \n${LONG}`,
    ],
    [
      'on one line with spaces behind it',
      `I Translate it.\n\n|X """|M* ${SALES}|X """  \n|I \n|X """|M* ${NORTH}|X """`,
    ],
    [
      'with nothing in them',
      `I ${ASK}\n\n|X """|X """\n|I \n${BOARD}\n|X """|M* \n${SALES}\n|X """`,
    ],
    [
      'opened with spaces behind it',
      `I ${ASK}\n|X """|M*    \n${SALES}\n|X """\n|I ${BOARD}`,
    ],
    [
      'closed at the end of a line',
      `I ${ASK}\n|X """|M* ${SALES}\n${NORTH}|X """\n|I ${BOARD}`,
    ],
    [
      'closed at the end of a line, with spaces',
      `I ${ASK}\n|X """|M* ${SALES}\n${NORTH}|X """ \n|I ${BOARD}`,
    ],
    [
      'with three quotes in a line',
      `I ${ASK}\n|X """|M* \nSay """hi""" now.\n${SALES}\n|X """\n|I ${BOARD}`,
    ],
    [
      'with one more block behind it',
      `I ${ASK}\n|X """|M* ${SALES}\n${NORTH}|X """\n|I ${BOARD}\n|X """|M* \n${SALES}\n|X """`,
    ],
    ['single quotes', `I ${ASK}\n|X '''|M* \n${SALES}\n|X '''\n|I ${BOARD}`],
    [
      'in an example',
      `I ${ASK}\n\n|X Example:|E \n|X """|E \ngood\n|X """\n|I ${BOARD}`,
    ],
    [
      'after a label',
      `X Report:|M(report) \n|X """|M*(report) \n${SALES}\n|X """\n|I ${BOARD}`,
    ],
    ['never closed', `I ${ASK}\n"""\n${SALES}`],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: lines that split', () => {
  test.each([
    [
      'a named text, and words behind it',
      `I Summarize this report.\n\n|X ---\n|M*(report) ${SALES}\n|X ---\n|I ${BOARD}`,
    ],
    [
      'words behind it that are long',
      `I Summarize this report.\n\n|X ---\n|M*(report) ${SALES}\n|X ---\n|I \n${LONG}`,
    ],
    [
      'a named text without an end',
      `I Summarize this report.\n\n|X ---\n|M*(report) ${SALES}`,
    ],
    [
      'a request behind the line',
      `I Summarize this report.\n|X ---\n|I \nUse 3 bullets.\n|X ---\n|M*(report) ${BOARD}`,
    ],
    [
      'a request on the sixth line',
      `I Summarize this report.\n|X ---\n|M*(report) \n\n\n\n\nUse 3 bullets.\n|X ---\n|I ${BOARD}`,
    ],
    [
      'a request after the first words',
      `I Summarize this report.\n|X ---\n|M*(report) ${SALES}\nUse 3 bullets.\n|X ---\n|I ${BOARD}`,
    ],
    ['nothing behind the line', 'I Summarize this report.\n|X ---'],
    [
      'a label in front',
      `X Report:|M(report) \n|X ---\n|M*(report) Task: ${SALES}\n\nSummarize the report.\n|X ---\n|I ${BOARD}`,
    ],
    [
      'an example',
      `I ${ASK}\n\n|X Example:|E \n|X ---\n|E good\n|X ---\n|I ${BOARD}`,
    ],
    [
      'an example with an input',
      `I ${ASK}\n\n|X Example:|E \n|X ---\n|X Input:|M*(input)  Great phone\n|X Output:|E  good\n|X ---\n|I ${BOARD}`,
    ],
    [
      'nothing that names it',
      `I ${ASK}\n|X ---\n|I ${SALES}\n|X ---\n|I ${BOARD}`,
    ],
    [
      'behind an example',
      `I ${ASK}\n\n|X Example:|E \ngood\n|X ---\n|I ${BOARD}`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: a block between quotes', () => {
  test.each([
    ['three words', `I ${ASK}\n\n|M* "Sales went up"\n|I \n${BOARD}`],
    ['two words', `I ${ASK}\n\n"Sales up"\n\n${BOARD}`],
    ['two words with more space', `I ${ASK}\n\n  "Sales  up"  \n\n${BOARD}`],
    ['first in the prompt', `M* "${SALES}"\n|I \n${ASK}`],
    [
      'with the name of an instruction',
      `I Summarize this report.\n\n|M*(report) "${SALES}"\n|I \n${BOARD}`,
    ],
    [
      'in a report',
      `I ${ASK}\n\n|X Report:|M(report) \n${SALES}\n\n"${NORTH}"\n\n${BOARD}`,
    ],
    ['two lines', `I ${ASK}\n\n|M* "${SALES}\n${NORTH}"\n|I \n${BOARD}`],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: where a label ends', () => {
  test.each([
    [
      'a request after a line of spaces',
      `X Email:|M(email)  ${SALES}\n  \n|I Summarize the email above.`,
    ],
    [
      'a request on the same line',
      `X Email:|M(email)  ${SALES}\n\n|I Summarize the email above.`,
    ],
    [
      'a request right after the label',
      `I ${ASK}\n\n|X Email:|M(email) \n\nSummarize the email above.\n\n${BOARD}`,
    ],
    [
      'a request right after an empty label, and one more',
      `X Email:|M(email) \n\n${SALES}\n\n|I Summarize the email above.`,
    ],
    [
      'a request for something else',
      `I ${ASK}\n\n|X Email:|M(email)  ${SALES}\n\nSend me the numbers.`,
    ],
    [
      'a request after a bad example',
      `I ${ASK}\n\n|X Bad example:|M*(example)  ${SALES}\n\n|I Summarize the report.`,
    ],
    [
      'a request after an example',
      `I ${ASK}\n\n|X Example:|E  good\n\n|I Write a reply.`,
    ],
    [
      'other words after an example',
      `I ${ASK}\n\n|X Example:|E  good\n\n${BOARD}`,
    ],
    [
      'a request right after the label of an example',
      `I ${ASK}\n\n|X Example:|E \n\nWrite a reply.`,
    ],
    [
      'a label of a text in front of long words',
      `I Summarize the text below.\n\n|X Report:|M(report)  ${SALES}\n\n|X Task:|I  ${ASK}\n\n${LONG}`,
    ],
    [
      'a place of the next question',
      `I ${ASK}\n\n|X Example:|E  good\n\n|I The next one: |P(review) {{review}}`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: a place ends an example', () => {
  test.each([
    [
      'Now this one: {{review}}',
      `I ${ASK}\n\n|X Example:|E  good\n\n|I Now this one: |P(review) {{review}}`,
    ],
    [
      'Now this one:{{review}}',
      `I ${ASK}\n\n|X Example:|E  good\n\n|I Now this one:|P(review) {{review}}`,
    ],
    [
      'Now this one:\t$REVIEW',
      `I ${ASK}\n\n|X Example:|E  good\n\n|I Now this one:\t|P(review) $REVIEW`,
    ],
    [
      'Now this one: [REVIEW]',
      `I ${ASK}\n\n|X Example:|E  good\n\n|I Now this one: |P(review) [REVIEW]`,
    ],
    [
      'Now this one: <review here>',
      `I ${ASK}\n\n|X Example:|E  good\n\n|I Now this one: |P(review) <review here>`,
    ],
    [
      'Now this one: {{review}} and more',
      `I ${ASK}\n\n|X Example:|E  good\n\n|I Now this one: |P(review) {{review}}|I  and more`,
    ],
    [
      `${'a '.repeat(20)}: {{review}}`,
      `I ${ASK}\n\n|X Example:|E  good\n\n|I ${'a '.repeat(20)}: |P(review) {{review}}`,
    ],
    [
      `The next one: {{review}}\n${BOARD}`,
      `I ${ASK}\n\n|X Example:|E  good\n\n|I The next one: |P(review) {{review}}|I \n${BOARD}`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: words that end no example', () => {
  test.each([
    [
      'At 10:30 {{review}}',
      `I ${ASK}\n\n|X Example:|E  good\n\nAt 10:30 {{review}}`,
    ],
    [
      `${'a '.repeat(21)}: {{review}}`,
      `I ${ASK}\n\n|X Example:|E  good\n\na ${'a '.repeat(20)}: {{review}}`,
    ],
    [
      'It was good: really',
      `I ${ASK}\n\n|X Example:|E  good\n\nIt was good: really`,
    ],
    [
      'It was {{review}}',
      `I ${ASK}\n\n|X Example:|E  good\n\nIt was {{review}}`,
    ],
    [
      'It was good\nNow this one: {{review}}',
      `I ${ASK}\n\n|X Example:|E  good\n\nIt was good\nNow this one: {{review}}`,
    ],
    [
      'One: two: {{review}}',
      `I ${ASK}\n\n|X Example:|E  good\n\nOne: two: {{review}}`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: an input and an output', () => {
  test.each([
    [
      'a request after the last input',
      `X Input:|M*(input)  Great phone\n|X Output:|E  good\n\n|X Input:|M*(input)  ${SALES}\n\n|I Summarize the text above.`,
    ],
    [
      'two pairs, and a new input',
      `I ${ASK}\n\n|X Input:|M*(input)  Great phone\n|X Output:|E  good\n\n|X Input:|M*(input)  Weak battery\n|X Output:|E  bad\n\n|X Input:|M*(input)  |P(review) {{review}}|M*(input) \n|X Output:`,
    ],
    [
      'the texts on lines of their own',
      `I ${ASK}\n\n|X Input:|M*(input) \nGreat phone\n\n|X Output:|E \ngood`,
    ],
    [
      'an output without a text',
      `I ${ASK}\n\n|X Input:|M(input)  Great phone\n|X Output:`,
    ],
    [
      'an output with only signs',
      `I ${ASK}\n\n|X Input:|M(input)  Great phone\n|X Output:|I  ...`,
    ],
    [
      'an input without a text',
      `I ${ASK}\n\n|X Input:|M(input) \n|X Output:|I  good`,
    ],
    [
      'an input with only signs',
      `I ${ASK}\n\n|X Input:|M(input)  ...\n|X Output:|I  good`,
    ],
    [
      'an input with only a place',
      `I ${ASK}\n\n|X Input:|M(input)  |P(review) {{review}}|M(input) \n|X Output:|I  good`,
    ],
    [
      'an input with only digits',
      `I ${ASK}\n\n|X Input:|M*(input)  7\n|X Output:|E  8`,
    ],
    [
      'an input in a code block',
      `I ${ASK}\n\n|X Input:|M(input) \n|X \`\`\`\n|X \`\`\`\n|X Output:|I  good`,
    ],
    [
      'a heading between them',
      `I ${ASK}\n\n|X Input:|M(input)  Great phone\n|X ## The plan for May\n|X Output:|I  good`,
    ],
    [
      'the text of the output three lines down',
      `I ${ASK}\n\n|X Input:|M*(input)  Great phone\n|X Output:|E \n\n\ngood`,
    ],
    [
      'an output 59 lines further',
      `I ${ASK}\n\n|X Input:|M*(input)  Great phone${'\n'.repeat(59)}|X Output:|E  good`,
    ],
    [
      'two inputs, and one output',
      `I ${ASK}\n\n|X Input:|M(input)  Great phone\n|X Input:|M*(input)  Weak battery\n|X Output:|E  bad`,
    ],
    [
      'a question and an answer',
      `I ${ASK}\n\n|X Q:|M*(input)  Is tea hot?\n|X A:|E  yes\n\n|X Q:|M*(input)  Is ice hot?`,
    ],
    [
      'an email and an answer under "Example:"',
      `I ${ASK}\n\n|X Example:|E \n|X Email:|M*(input)  ${SALES}\n|X Answer:|E  good`,
    ],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: the text that an instruction names', () => {
  test.each([
    [
      'one of 100 characters',
      `I Summarize the text below.\n\n|M(text) ${'Sales '.repeat(16)}well`,
    ],
    [
      'one of 99 characters',
      `I Summarize the text below.\n\n${'Sales '.repeat(16)}up.`,
    ],
    [
      'a short one, with 300 characters to the end',
      `I Summarize the text below.\n\n|M(text) ${SALES}\n\n${NORTH} ${'a '.repeat(118)}ab.`,
    ],
    [
      'a short one, with 299 characters to the end',
      `I Summarize the text below.\n\n${SALES}\n\n|M(text) ${NORTH} ${'a '.repeat(118)}ab`,
    ],
    [
      'a long one',
      `I Summarize the text below.\n\n|M(text) ${LONG}\n\n${BOARD}`,
    ],
    ['a short one', `I Summarize the text below.\n\n${SALES}`],
    [
      'a short one behind a colon',
      `I Summarize the text below:\n\n\n|M(text) ${SALES}`,
    ],
    [
      'a short one behind a colon and spaces',
      `I Summarize the text below:  \n\n|M(text) ${SALES}`,
    ],
    [
      'a short one behind a colon in the middle',
      `I Summarize the text below: all of it.\n\n${SALES}`,
    ],
    ['a list', `I Summarize the text below.\n\n- ${LONG}`],
    [
      'one more request',
      `I Summarize the text below.\n\nUse 3 bullets. ${LONG}`,
    ],
    ['another task', `I Summarize the text below.\n\nAnother thing: ${LONG}`],
    [
      'one instruction in between',
      `I Summarize the text below.\n\n${ASK}\n\n|M(text) ${LONG}`,
    ],
    [
      'two names',
      `I Summarize the report below.\n\nUse the notes below.\n\n|M(notes) ${LONG}`,
    ],
    [
      'a name and one without a name',
      `I Summarize the report below.\n\nDo what stands below.\n\n|M(report) ${LONG}`,
    ],
    [
      'a request behind it',
      `I Summarize the text below.\n\n|M(text) ${LONG}\n\n|I Translate the text into French.\n\n${LONG}`,
    ],
    ['words without an instruction', `I ${BOARD}\n\n${LONG}`],
    ['a long one right away', `I ${LONG}\n\nSummarize the text above.`],
  ])('%s', (_, marked) => {
    expectParts(marked);
  });
});

describe('R8: a bad example under a heading', () => {
  test('is material that is called an example', () => {
    const prompt = `${ASK}\n\n## Before\n${SALES}`;
    expect(cut(prompt).at(-1)).toMatchObject({
      kind: 'material',
      name: 'example',
      from: prompt.indexOf(SALES),
      to: prompt.length,
    });
  });
});

describe('the words of some parts', () => {
  const prompt = `${ASK}\n<report>${SALES}</report>${BOARD}`;

  test('an empty prompt has no parts', () => {
    expect(cut('')).toEqual([]);
  });

  test.each([
    ['instructions', ['instructions'], `${ASK}\n\n${BOARD}`],
    ['material', ['material'], SALES],
    ['two kinds', ['material', 'mark'], `<report>\n${SALES}\n</report>`],
    ['a kind that is not there', ['example'], ''],
  ])('%s', (_, kinds, text) => {
    expect(textIn(prompt, cut(prompt), kinds)).toBe(text);
  });
});

describe('R7: the language of the instructions', () => {
  test.each([
    ['one German word is not enough', 'Nenne Haus Baum Tisch Stuhl'],
    ['as many English words', 'Nenne bitte the list Haus Baum'],
    ['half of the letters are not Latin', 'ab cd ef жзи йкл'],
    ['a few Russian words', 'Explain the words спутник and водка to our team'],
    [
      'a request for English with a German text behind it',
      '  Translate into English: Der Bericht ist für die Kunden',
    ],
    [
      'the same in 80 characters',
      'Translate this into English, in words that every customer of our new shops knows: Der Bericht ist für die Kunden und nicht für das Team, und er ist auf der Seite von dem Shop',
    ],
  ])('it says nothing with %s', (_, prompt) => {
    expect(isEnglish(prompt)).toBe(true);
  });

  test.each([
    ['two German words', 'Nenne bitte Haus Baum Tisch'],
    ['more German than English words', 'Nenne bitte the Haus Baum'],
    ['Russian', 'Напиши короткий отчёт о продажах в мае'],
    ['more than half is not Latin', 'ab cd ef жзи йклм'],
    [
      'a German request with "in Excel"',
      'Fasse den Bericht in Excel zusammen: nenne die Zahlen',
    ],
    [
      'a verb that is English and no name of a language',
      'Plan bitte das Treffen: nenne die Zeit und den Ort',
    ],
  ])('not English: %s', (_, prompt) => {
    expect(isEnglish(prompt)).toBe(false);
  });
});
