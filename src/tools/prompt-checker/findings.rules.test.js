import { describe, expect, test } from 'vitest';
import { findingsIn, hidePrivate } from './findings.js';

const see = (prompt, use = 'again') => findingsIn({ prompt, use });
const only = (nr, prompt, use) =>
  see(prompt, use).filter((finding) => finding.nr === nr);
const wordsOf = (nr, prompt, use) =>
  only(nr, prompt, use).map(({ words }) => words);

// [prompt, the words of each finding]. What is missing has no words, so its words are ''.
const finds = (nr, cases, use) =>
  test.each(cases)(`${nr} in %j`, (prompt, ...words) => {
    expect(wordsOf(nr, prompt, use)).toEqual(words);
  });

const PROSE = 'The north grew faster than the south. ';

describe('R9 (1): no clear task', () => {
  finds(1, [
    // As somebody types in a search box.
    ['vlookup returns #N/A'],
    ['  vlookup returns an error\n'],
    ['7 day forecast lisbon'],
    ['cheap train from lisbon to porto on a friday evening with a'],
    ['cheap train from lisbon to porto on a friday evening with a dog', ''],
    ['quarterly numbers', ''],
    ['Quarterly numbers north', ''],
    ['quarterly numbers {{north}} region', ''],
  ]);

  test('without a task, its reader and its form say nothing yet', () => {
    for (const use of ['once', 'again'])
      expect(
        see(
          'You are an experienced lawyer who knows all about the rent of flats and houses in the north, and you work for a large office in a city with many people who rent one.',
          use,
        ).map(({ nr }) => nr),
      ).toEqual([1]);
  });
});

describe('R9 (2): more than one task', () => {
  const NEXT = 'Next, write a poem about garden flowers blooming.';
  finds(2, [
    // The prompt says so, with a second request.
    [
      'Summarize {{report}}. Another thing: write a letter to the bank.',
      'Another thing',
    ],
    ['Summarize {{report}}. Another thing: we are closed on Friday.'],
    ['Read it and explain. Another thing: we are closed on Friday.'],
    ['We are closed on Friday. Another thing: write a letter to the bank.'],
    ['Another thing: write a letter to the bank.'],
    // Two results, each from a text of its own.
    [
      'Summarize the report in 3 bullets. Translate the email to Dutch.\n{{report}}\n{{email}}',
      'Translate the email to Dutch.',
    ],
    [
      'Summarize the report in 3 bullets. Translate the email to Dutch.\n<report>\nAll is well.\n</report>\n<email>\nWe are open.\n</email>',
      'Translate the email to Dutch.',
    ],
    [
      'Look at the report again. Translate the email to Dutch.\n{{report}}\n{{email}}',
    ],
    [
      'Summarize the report in 3 bullets. Translate the report to Dutch.\n{{report}}\n{{email}}',
    ],
    [
      'Summarize the report in 3 bullets. Translate the email to Dutch in the same tone.\n{{report}}\n{{email}}',
    ],
    [
      'Summarize the report in 3 bullets. Make a table of the email and the report with dates.\n{{report}}\n{{email}}',
    ],
    [
      'Summarize the report and the email in 3 bullets. Translate the email to Dutch.\n{{report}}\n{{email}}',
    ],
    [
      'Summarize my week in 3 bullets. Translate the email to Dutch.\n{{report}}\n{{email}}',
    ],
    // A new thing after the material, with no word of what came before it.
    [`Summarize {{report}} in 3 bullets. ${NEXT}`, NEXT],
    [`Summarize the report.\n<report>\nAll is well.\n</report>\n${NEXT}`, NEXT],
    [
      `Summarize {{name}} in 3 bullets. ${NEXT}\n<report>\nAll is well.\n</report>`,
    ],
    [`Summarize my week.\n---\n${NEXT}\n---\n{{report}}`],
    [`Summarize my week. ${NEXT}`],
    [`{{report}}\n${NEXT}`],
    [
      'Summarize {{report}} in 3 bullets. Garden flowers bloom in early spring.',
    ],
    [
      'Summarize {{report}} in 3 bullets. Then write a poem about its garden flowers.',
    ],
    [
      'Summarize {{report}} in 3 bullets. Then write a poem about garden flowers, and let it rhyme.',
      'Then write a poem about garden flowers, and let it rhyme.',
    ],
    [
      'Summarize {{report}} by monday. Then write a poem about garden flowers, ready on monday.',
      'Then write a poem about garden flowers, ready on monday.',
    ],
    [
      'Summarize {{report}} on garden matters. Then write a poem about garden flowers.',
    ],
    ['Summarize {{report}} in 3 bullets. Then write a poem.'],
    ['Summarize {{report}} in 3 bullets. Then write a poem about me.'],
  ]);
});

describe('R9 (4): who will read it', () => {
  const ARTICLE = 'Write an article about bikes in 300 words.';
  finds(4, [
    [ARTICLE, ''],
    [`${ARTICLE}\n\nReader: busy shop keepers`],
    [`${ARTICLE}\n\nReaders: busy shop keepers`],
    [`${ARTICLE}\n\n# Reader\nBusy shop keepers`],
    // A heading without anything under it, and another heading.
    [`${ARTICLE}\n\nReader:`, ''],
    [`${ARTICLE}\n\nStyle: plain and warm`, ''],
    [
      'Write an article in 300 words with a quote from two readers.\n\nStyle: plain and warm',
      '',
    ],
  ]);
});

describe('R9 (5): the form of the answer', () => {
  finds(5, [
    ['Explain {{topic}}.', ''],
    ['Explain {{topic}} in the usual format.'],
    ['Explain {{topic}} as a poem or a song.'],
    ['Explain {{topic}} as a poem or an ode.'],
    ['Explain {{topic}} as an ode or a poem.'],
    ['Explain {{topic}} as a poem.', ''],
  ]);
});

describe("R9 (6): material that isn't there", () => {
  finds(6, [
    ['Summarize the report below.\n\n<report>\n</report>', 'the report below'],
    ['Summarize the report below.\n\n<report>\nAll is well.\n</report>'],
    // By its name, or by its side.
    ['Summarize the report above.\n\n<report>\nAll is well.\n</report>'],
    [
      'Summarize the text above.\n\n<report>\nAll is well.\n</report>',
      'the text above',
    ],
    ['{{notes}}\nSummarize the text above.'],
    ['Summarize the text below.\n{{notes}}'],
    ['{{notes}}\nSummarize the text below.', 'the text below'],
    ['Summarize the following text.\n{{notes}}'],
    ['Summarize this text.\n{{notes}}'],
    // By a label of its own.
    ['Answer the attached questions.\nQuestions: where is the bus today'],
    [
      'Answer the attached questions.\nQuestions: where',
      'the attached questions',
    ],
    // What is attached can't be seen, whatever comes after it.
    [
      'Summarize the attached report.\nThe shop was closed in May.',
      'the attached report',
    ],
    // The text that is being written.
    ['Write a report on bikes. This report goes to the board.'],
    ['Write a summary of this article.', 'this article'],
    ['In this report I want to show our growth. Help me.'],
    ['In this report,  we  want to show our growth. Help me.'],
    ['Summarize this article because we want to know more.', 'this article'],
    // Each place once.
    ['Summarize this attached report.', 'this attached report'],
    [
      'Compare this article with the report below.',
      'the report below',
      'this article',
    ],
    // Between quotes, after the sentence.
    ['Is this email too direct? "Send me the numbers today."'],
    ['Is this email too direct?  "Send me the numbers today."'],
    ['Is this email too direct? "Send the numbers."'],
    ['Is this email too direct? \u201cSend me the numbers today.\u201d'],
    ["Is this email too direct? 'Send me the numbers today.'"],
    // After a colon.
    ['Translate this text for me: good morning'],
    ['Translate this text for me:', 'this text'],
    // On a line after it.
    ['Translate this text.\nhello'],
    ['Translate this text.\n\n\nhello'],
    ['Translate this text.\nUse short words.', 'this text'],
    ['Translate this text.\n  Use short words.', 'this text'],
    // On a line before it.
    ['The shop was closed in May.\nSummarize the text above.'],
    ['We were closed.\nSummarize the text above.'],
    ['We were closed.\n\n\nUse short words only.\nSummarize the text above.'],
    ['The shop will give refunds.\nSummarize the text above.'],
    ['Use short words only.\nSummarize the text above.', 'the text above'],
    ['For our board, explain the text above.', 'the text above'],
  ]);

  test.each([
    ['below', 'Summarize the e-mail below.', '<email>\n{{email}}\n</email>'],
    [
      'two spaces',
      'Summarize the report  below.',
      '<report>\n{{report}}\n</report>',
    ],
    [
      'a file below',
      'Compare the files below.',
      '<files>\n{{files}}\n</files>',
    ],
    ['an attached file', 'Compare the attached files.', ''],
    [
      'an attached text',
      'Compare the attached reports.',
      '<reports>\n{{reports}}\n</reports>',
    ],
  ])('what to add for %s', (_, prompt, add) => {
    expect(only(6, prompt)[0].add).toBe(add);
  });
  test('a one-time question gets a place to paste in', () => {
    expect(only(6, 'Summarize the report below.', 'once')[0].add).toBe(
      '<report>\n[paste the report here]\n</report>',
    );
  });
  test.each([
    [
      'Summarize the report below.',
      '"the report below" is mentioned, and nothing comes after it. Add the report, or say why that\'s fine.',
    ],
    [
      'Summarize the report above.',
      'Nothing stands above this. Is it earlier in the same chat?',
    ],
    [
      'Summarize the attached report.',
      "A file can't be seen here. Will you attach it?",
    ],
  ])('the callout of %j', (prompt, ask) => {
    expect(only(6, prompt)[0].ask).toBe(ask);
  });
});

describe("R9 (7): what to do when it doesn't know", () => {
  finds(7, [
    ['Find the end date in {{contract}}.', ''],
    ['I need you to find the end date in {{contract}}.', ''],
    // Not in an order.
    ['Our shop tries to find customers. Translate {{letter}} to Dutch.'],
    ['We know what to extract. Translate {{letter}} to Dutch.'],
    // One of several orders.
    ['Compare {{report}} with last year. Write it in Dutch.', ''],
  ]);

  // What to add has the name of the material, and its number.
  const facts = (name, no = "doesn't") =>
    `If the ${name} ${no} have the answer, write "Not in the ${name}".`;
  const TEXT = '\nThe flat is rented until May.\n';
  test.each([
    ['Find the end date in {{lease}}.', facts('lease')],
    ['Find the end date in {{lease a}}.', facts('lease')],
    ['Find the end date in {{lease x}}.', facts('lease x')],
    ['Find the end date in {{plan b lease}}.', facts('plan b lease')],
    ['Find the end date in {{lease 2024 final}}.', facts('text')],
    ['Find the end date in {{2024 lease}}.', facts('text')],
    ['Find the end date in {{x}}.', facts('text')],
    ['Find the end date in {{input}}.', facts('text')],
    [
      'Find the end date in {{the signed lease of the flat in the old street}}.',
      facts('text'),
    ],
    [`Find the end date.\n<lease>${TEXT}</lease>`, facts('lease')],
    // A text that is there goes before a place for one, and a name before none.
    [`Find the end date for {{flat}}.\n<lease>${TEXT}</lease>`, facts('lease')],
    [
      `Find the end date.\n"""${TEXT}"""\n<lease>${TEXT}</lease>`,
      facts('lease'),
    ],
    // Without a name, a word of the instructions, and then one of the prompt.
    [
      'Find the end date of the Contract.\n"""\nThe report says May.\n"""',
      facts('contract'),
    ],
    ['Find the end date.\n"""\nThe report says May.\n"""', facts('report')],
    [`Find the end date.\n"""${TEXT}"""`, facts('text')],
    // One or many.
    ['Find the end date in {{notes}}.', facts('notes', "don't")],
    ['Find the end date in {{data}}.', facts('data', "don't")],
    ['Find the end date in {{transcript}}.', facts('transcript')],
    ['Find the end date in {{address}}.', facts('address')],
    [
      'Check {{report}}.',
      'Use only what the report says. If something important for the reader is missing in it, say what in one line at the end.',
    ],
    [
      'Check {{notes}}.',
      'Use only what the notes say. If something important for the reader is missing in them, say what in one line at the end.',
    ],
  ])('what to add to %j', (prompt, add) => {
    expect(only(7, prompt).map((found) => found.add)).toEqual([add]);
  });
});

describe('R9 (9): only what not to do', () => {
  finds(9, [
    ['Explain {{topic}}. No bullets.', 'No bullets'],
    ['Explain {{topic}}. If it is long, no bullets.'],
    ['Explain {{topic}}. Check if it is right, and no bullets.', 'no bullets'],
    ['Explain {{topic}}. No bullets.\n\nExample:\nIt is a shop.'],
    // Something else says it.
    ['Explain {{topic}} in a friendly tone. Do not be formal.'],
    ['Explain {{topic}}. Do not be formal. Sound like a neighbor.'],
    ['Explain {{topic}}. No bullets. Use full paragraphs.'],
    // The form is the one of the text, or there is a pattern for it.
    ['Categorize {{email}}. No lists.'],
    ['Categorise {{email}}. No lists.'],
    ['Find the day in {{email}} as YYYY-MM-DD. No lists.'],
    // A form and a manner are two findings, in the order of the text.
    [
      'Explain {{topic}}. Do not be formal. No bullets.',
      'Do not be formal',
      'No bullets',
    ],
  ]);

  test('two of the same kind are one finding, with both places', () => {
    const prompt = 'Explain {{topic}}. No markdown. No bullets.';
    const found = only(9, prompt);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      words: 'No markdown',
      other: { words: 'No bullets', from: prompt.indexOf('No bullets') },
    });
    expect(only(9, 'Explain {{topic}}. No bullets.')[0]).not.toHaveProperty(
      'other',
    );
  });
  test.each([
    ['No bullets.', 'Write it as [say which form, such as full paragraphs].'],
    [
      'Do not be formal.',
      'Write like [say who, such as a colleague who explains it at lunch].',
    ],
    ['Do not make it too long.', 'Use at most [say how many] words.'],
  ])('what to add for %j', (words, add) => {
    expect(only(9, `Explain {{topic}}. ${words}`)[0].add).toBe(add);
  });
});

describe('R9 (10): an example that breaks a rule', () => {
  const QUIET = 'Reply to {{review}}. No exclamation marks.';
  const DEAR = 'Reply to {{review}}. Start with "Dear".';
  const JSON_ONLY = 'Reply to {{review}} with only JSON.';
  finds(10, [
    [`${QUIET}\n\nExample:\nThanks a lot!`, 'Thanks a lot!'],
    // One of two rules is enough.
    [`${QUIET} No emojis.\n\nExample:\nThanks a lot!`, 'Thanks a lot!'],
    // With several examples, only what all of them break is sure.
    [`${QUIET}\n\nExamples:\n- Thanks!\n- Great!`, '- Thanks!\n- Great!'],
    [
      `${QUIET}\n\nExamples:\n- Thanks!\n  \n- Great!`,
      '- Thanks!\n  \n- Great!',
    ],
    [`${QUIET}\n\nExamples:\n- Thanks!\n- Sorry`],
    // The marks of a list are no part of an example.
    [`${DEAR}\n\nExamples:\n- Dear Ann\n- Dear Bob`],
    [`${DEAR}\n\nExamples:\n  - Dear Ann\n  - Dear Bob`],
    [`${DEAR}\n\nExamples:\n* Dear Ann`],
    [`${DEAR}\n\nExamples:\n\u2022 Dear Ann`],
    [`${DEAR}\n\nExamples:\n1. Dear Ann`],
    [`${DEAR}\n\nExamples:\n12) Dear Ann`],
    [`${DEAR}\n\nExamples:\n-  Dear Ann`],
    [`${DEAR}\n\nExamples:\n- Hi Ann`, '- Hi Ann'],
    [
      'Reply to {{review}} in at most 10 characters.\n\nExamples:\nYes - no way',
      'Yes - no way',
    ],
    // Nor is the input in front of an arrow.
    [`${DEAR}\n\nExample:\nlate again -> Dear Ann`],
    [`${DEAR}\n\nExample:\nlate again => Dear Ann`],
    [`${DEAR}\n\nExample:\nlate again \u2192  Dear Ann`],
    [`${DEAR}\n\nExample:\nlate again -> Hi Ann`, 'late again -> Hi Ann'],
    // On more than one line, and with spaces around them.
    [`${JSON_ONLY}\n\nExamples:\n{\n"a": 1\n}`],
    [`${JSON_ONLY}\n\nExamples:\n{"a": 1} \n  [2]`],
    [`${JSON_ONLY}\n\nExample:\nLate`, 'Late'],
  ]);
});

describe("R9 (11): material that isn't marked", () => {
  const LONG = PROSE.repeat(10).trim();
  finds(11, [
    [`Translate the text below to Dutch.\n\n${LONG}`, LONG],
    // A place in the middle is a part of it.
    [
      `Translate the text below to Dutch.\n\n${LONG} {{name}} was there. ${LONG}`,
      `${LONG} {{name}} was there. ${LONG}`,
    ],
    [
      `Translate the text below to Dutch.\n\n${PROSE.repeat(5)}{{name}} was there. ${PROSE.repeat(5).trim()}`,
      `${PROSE.repeat(5)}{{name}} was there. ${PROSE.repeat(5).trim()}`,
    ],
    // An example of how not to do it is no material.
    [`Reply to {{review}}.\n\n## Bad example\n${LONG}`],
  ]);
});

describe('R9 (12): maybe private', () => {
  const CARD = '4111 1111 1111 1111';
  const PAY = 'Write a letter.';
  finds(12, [
    [`${PAY} Pay with ${CARD}.`, CARD],
    // A long order number can have the right check digit.
    [`${PAY} Order ${CARD}.`],
    [`${PAY} Order: ${CARD}.`],
    [`${PAY} Order number ${CARD}.`],
    [`${PAY} Order number: ${CARD}.`],
    [`${PAY} Invoice no ${CARD}.`],
    [`${PAY} Invoice no. ${CARD}.`],
    [`${PAY} Ticket id ${CARD}.`],
    [`${PAY} Tracking ${CARD}.`],
    [`Order ${CARD} is late. Write a letter to the shop about it.`],
    [`${PAY} The order is paid: ${CARD}.`, CARD],
    // One word of at least 6 characters, with a digit or a sign.
    [`${PAY}\npassword: abc123`, 'abc123'],
    [`${PAY}\n(password: abc12)`],
    [`${PAY}\n((password: abc12))`],
    [`${PAY}\npassword: ab,cd1`, 'ab,cd1'],
    // Code, and something that only looks like it.
    [`${PAY}\npassword: process.env.DB_1`],
    [`${PAY}\npassword: macos.2027`, 'macos.2027'],
  ]);
});

describe('R12: what is private gets a name in its place', () => {
  test.each([
    ['Is hunter22 fine?', 'password: hunter22', 'Is (a password) fine?'],
    ['Is hunter22 fine?', '(my password: hunter22).', 'Is (a password) fine?'],
    ['Is ab12 fine?', 'password: ab12', 'Is (a password) fine?'],
    // Too short, or an ordinary word.
    ['Is ab1 fine?', 'password: ab1', 'Is ab1 fine?'],
    ['Is it required now?', 'password: required', 'Is it required now?'],
    // In another order than in the prompt.
    [
      'First hunter22, then summer33.',
      'password: summer33\npassword: hunter22',
      'First (a password), then (a password).',
    ],
    // The longest one gives the name.
    [
      'Ask tom1@acme.com now.',
      'password: tom1\nMail tom1@acme.com',
      'Ask (an email address) now.',
    ],
    // A letter that gets longer in lower case.
    [
      '\u0130 think hunter22 is fine.',
      'password: hunter22',
      '\u0130 think (a password) is fine.',
    ],
    ['Is HUNTER22 fine?', 'password: hunter22', 'Is (a password) fine?'],
  ])('%j with the prompt %j', (text, prompt, hidden) => {
    expect(hidePrivate(text, prompt)).toBe(hidden);
  });
});

describe('R11: the words in a callout and in what to add', () => {
  test.each([
    ['Write a friendly reply to {{email}}.', 'Friendly'],
    ['Write a FRIENDLY reply to {{email}}.', 'Friendly'],
  ])('a word of %j starts with a capital', (prompt, word) => {
    expect(only(3, prompt)[0].add).toBe(
      `${word} means [say what you would see in the text].`,
    );
  });

  // "Thanks! " and then as many characters as it takes.
  const askOf = (example) =>
    only(
      10,
      `Reply to {{review}}. No exclamation marks.\n\nExample:\n${example}`,
    )[0].ask;
  const say = (words) =>
    `The example "${words}" breaks one of your rules. Change one of the two, or say why that's fine.`;
  test.each([
    ['60 characters', `Thanks! ${'a'.repeat(52)}`, `Thanks! ${'a'.repeat(52)}`],
    [
      '61 characters',
      `Thanks! ${'a'.repeat(53)}`,
      `Thanks! ${'a'.repeat(49)}...`,
    ],
    [
      'a space where it is cut',
      `Thanks! ${'a'.repeat(48)} ${'b'.repeat(20)}`,
      `Thanks! ${'a'.repeat(48)}...`,
    ],
    ['two lines', 'Thanks!\n\nWe  are open.', 'Thanks! We are open.'],
  ])('%s', (_, example, words) => {
    expect(askOf(example)).toBe(say(words));
  });
  test('a space after the words goes', () => {
    expect(
      only(
        8,
        'Reply to {{email}} with only JSON. Explain your choice (short).',
      )[0].ask,
    ).toBe(
      '"only JSON" and "Explain your choice" don\'t go together. Choose one, or say why that\'s fine.',
    );
  });
});
