import { describe, expect, test } from 'vitest';
import { findingsIn, isShortRequest } from './findings.js';

const see = (prompt, use = 'again') => findingsIn({ prompt, use });
const only = (nr, prompt, use) =>
  see(prompt, use).filter((finding) => finding.nr === nr);
const numbers = (prompt, use) => [
  ...new Set(see(prompt, use).map(({ nr }) => nr)),
];

// nr, id, name, and if it has words to add.
const KINDS = [
  [1, 'task', 'No clear task', true],
  [2, 'several', 'More than one task', false],
  [3, 'vague', 'A word that can mean anything', true],
  [4, 'reader', 'No word about who will read it', true],
  [5, 'form', 'No form for the answer', true],
  [6, 'absent', "Material that isn't there", true],
  [7, 'unsure', "What to do when it doesn't know", true],
  [8, 'clash', "Two instructions that don't go together", false],
  [9, 'onlyNot', 'Only what not to do', true],
  [10, 'example', 'An example that breaks a rule', false],
  [11, 'unmarked', "Material that isn't marked", false],
  [12, 'private', 'Maybe private', false],
];
const MISSING = [1, 4, 5, 7];

// A text of exactly this many characters, without any request in it.
const prose = (length) =>
  `${'The north grew faster than the south this year. '
    .repeat(Math.ceil(length / 48) + 1)
    .slice(0, length - 1)}.`;

const SALES = 'Sales went up in May and fell again in June.';

// The place has to be right for every finding, and only what is missing has none.
const expectPlace = (prompt, { nr, from, to, words, other }) => {
  if (MISSING.includes(nr)) {
    expect([from, to, words]).toEqual([null, null, '']);
    return;
  }
  expect(words).not.toBe('');
  expect(prompt.slice(from, to)).toBe(words);
  if (nr === 8) expect(prompt.slice(other.from, other.to)).toBe(other.words);
};

const flags = (nr, cases) =>
  test.each(cases)(`AC-9: ${nr} is found in %j`, (prompt, words, use) => {
    const findings = only(nr, prompt, use);
    expect(findings).toHaveLength(1);
    expectPlace(prompt, findings[0]);
    expect(findings[0].words.toLowerCase()).toContain(words.toLowerCase());
  });

const leaves = (nr, cases, use = 'again') =>
  test.each(cases)(`AC-9: ${nr} leaves alone %j`, (prompt) => {
    expect(only(nr, prompt, use)).toEqual([]);
  });

const TAX_LAWYER = 'You are an experienced tax lawyer.';

describe('1, no clear task', () => {
  flags(1, [
    [TAX_LAWYER, ''],
    ['You are a helpful assistant. Our users are nurses.', '', 'once'],
    [
      'Our company sells garden furniture in four countries. Most of our customers are over fifty.',
      '',
    ],
    [
      'The meeting on Tuesday was about the new office. Anna was there, and so was Tom. The rent is higher than last year.',
      '',
      'once',
    ],
  ]);

  leaves(1, [
    'What does a product owner do?',
    '10 names for a cat café',
    'Pros and cons of working from home',
    'Dutch translation of "good morning"',
    'Help me with my cover letter',
    "Let's plan a weekend in Rome",
    'Give me three ideas for dinner',
    "I'd like a recipe for lentil soup",
    'I need a packing list for a week in Norway',
    "I'm looking for a book like Dune",
    // One or two wrong letters in the verb.
    `Sumarize this text: ${SALES}`,
    `Tranlsate this text into Dutch: ${SALES}`,
  ]);

  describe('AC-16: the task can stand anywhere', () => {
    leaves(1, [
      `<instructions>\nSummarize the report in 3 bullets.\n</instructions>\n\n<report>\n${SALES}\n</report>`,
      '---\nWrite a poem about rain.\n---',
      `${TAX_LAWYER}\n\nTask: explain what a tax credit is in 3 sentences.`,
      `<report>\n${SALES}\n</report>\n\nSummarize the report in 3 bullets.`,
      `Email:\n${SALES}\n\nSummarize the email above in one sentence.`,
    ]);
  });

  test('a task that only stands in the material is no task', () => {
    const prompt = `${TAX_LAWYER}\n\n<email>\nPlease write a letter to the bank.\n</email>`;
    expect(only(1, prompt)).toHaveLength(1);
  });
});

describe('2, more than one task', () => {
  flags(2, [
    [
      'Summarize this report in 5 bullets: {{report}}. Another thing: write a job ad for a nurse.',
      'another thing',
    ],
    [
      'Translate "I am late" into French. Unrelated: what is the capital of Peru?',
      'unrelated',
      'once',
    ],
    [
      'Write a birthday card for my aunt. While you are at it, plan five dinners for next week.',
      'while you are at it',
      'once',
    ],
    [
      'Explain what a pivot table is. And a different question: how do I freeze the top row in Excel?',
      'a different question',
      'once',
    ],
    [
      `Summarize the report in 3 bullets. Translate the email into Spanish.\n\n<report>\n${SALES}\n</report>\n\n<email>\nHi Anna, the launch moves to May.\n</email>`,
      '',
    ],
  ]);

  leaves(2, [
    'Summarize {{report}} in 5 bullets. Also list the open questions.',
    'Write a haiku about Monday and a title for it.',
    'Read {{report}}. List the risks. Then rank them from high to low.',
    'Compare the report in {{report}} with the email in {{email}}.',
    'Explain in 3 sentences why two unrelated events can look linked.',
    'Rewrite this survey question as a different question: "How old are you?"',
    `Summarize the email in one sentence.\n\n<email>\nAnother thing: can you send me the file?\n</email>`,
  ]);
});

describe('3, a word that can mean anything', () => {
  // Here the words have to be exactly the word.
  test.each([
    ['Write a short summary of {{report}} for our board.', ['short']],
    ['Summarize {{report}} for our board. Keep it brief.', ['brief']],
    ['Write an engaging description of {{product}}.', ['engaging']],
    ['Write a friendly reply to {{email}}.', ['friendly']],
    ['Rewrite {{text}} and make it simple.', ['simple']],
    ['Write a good introduction to {{article}}.', ['good']],
    ['Write a short and friendly reply to {{email}}.', ['short', 'friendly']],
  ])('AC-9: 3 is found in %j', (prompt, words) => {
    const findings = only(3, prompt);
    expect(findings.map((finding) => finding.words)).toEqual(words);
    for (const finding of findings) expectPlace(prompt, finding);
  });

  leaves(3, [
    // A question, a fixed phrase or a name.
    'What makes a good manager?',
    'Is it a good idea to learn Python before SQL?',
    'List our short-term goals from {{plan}} in a table.',
    'Write a creative brief for {{product}} on one page.',
    'Explain how large language models work in 5 sentences.',
    // Closed by a number, a length or a form.
    'Write a short summary of {{report}} in 3 sentences.',
    'Summarize {{report}}. Keep it brief, at most 50 words.',
    'Write a short summary of {{report}} as a table.',
    // An explanation, a reader, a style guide or an example.
    'Write a friendly reply to {{email}}: use first names and thank them for writing.',
    'Write a friendly reply to {{email}}. Friendly means first names and no jargon.',
    'Write an engaging introduction to {{topic}} for nurses in their first year.',
    'Write a friendly reply to {{email}}. Follow the style guide in {{style_guide}}.',
    'Write a friendly reply to {{email}}.\n\nExample:\nHi Anna, thanks for your message! I have sent you a new one today.',
    // It is about something else than the answer.
    'List the small businesses in {{companies}} in a table.',
    'Write a SQL query that gives the last order of each customer, with a join if needed.',
    'Translate into Dutch: "A quick brown fox"',
  ]);

  describe('AC-10: a vague word in material or in an example', () => {
    leaves(3, [
      'Summarize the email in 2 sentences.\n\n<email>\nPlease keep it short, simple and friendly.\n</email>',
      'Translate the text into French.\n\n"""\nMake it engaging and brief.\n"""',
      'Translate the text below into French.\n\nText:\nMake it engaging and keep it brief.',
      'Write a reply to {{email}}.\n\nExample:\nWe keep it short and friendly.',
    ]);
  });
});

describe('4, no word about who will read it', () => {
  flags(4, [
    ['Write a summary of {{report}} in 5 bullets.', ''],
    ['Draft an announcement about our new opening hours in 100 words.', ''],
    ['Rewrite the article in {{article}} in plain English.', ''],
    ['Write an article about electric bikes in 800 words.', ''],
    ['Write a page for our website about bike repairs, in 200 words.', ''],
  ]);

  leaves(4, [
    'Write a summary of {{report}} for our board, in 5 bullets.',
    'Write a summary of {{report}} for me, in 5 bullets.',
    'Write a summary of {{report}} for us, in 5 bullets.',
    'Write a summary of {{report}} for my team, in 5 bullets.',
    'Audience: new customers\n\nWrite a page about bike repairs in 200 words.',
    'The reader has never used our app. Write an article about it in 300 words.',
    // The kind of text tells who reads it.
    'Write a reply to {{email}} in 3 sentences.',
    'Write a letter to my landlord about the broken heating.',
    'Write a birthday card with a joke about cats.',
    'Write a job ad for a night nurse in 150 words.',
    'Write release notes from {{tickets}} as a list.',
    // Not a text for people.
    'Write a SQL query that counts the orders of each customer.',
    'Write an Excel formula that adds A1 to A10.',
    'Write 3 unit tests for {{function}}.',
    // Not write, draft or rewrite.
    'Summarize {{report}} in 5 bullets.',
  ]);
});

describe('5, no form for the answer', () => {
  flags(5, [
    ['Explain what went wrong in {{incident}}.', ''],
    ['Compare {{offer_a}} and {{offer_b}}.', ''],
    ['What are the risks in {{contract}}?', ''],
    // 34 words, so not a short request.
    [
      'Explain how a heat pump works and why it costs less to run than a gas boiler, and also what happens to it when the weather outside gets very cold in the winter months.',
      '',
      'once',
    ],
  ]);

  leaves(5, [
    'Explain what went wrong in {{incident}} in 5 bullets.',
    'Explain what went wrong in {{incident}} in at most 100 words.',
    'Compare {{offer_a}} and {{offer_b}} in a table.',
    'Find the names in {{text}} and give them as JSON.',
    'Explain what went wrong in {{incident}}. Answer in French.',
    'Explain what went wrong in {{incident}}.\n\nExample:\nThe disk was full, so the site went down.',
    'Write a haiku about {{topic}}.',
    // The form follows from the task.
    'Translate {{text}} into Spanish.',
    'Correct the spelling in {{text}}.',
    'Shorten {{text}}.',
    'Classify {{ticket}} as a bug or a question.',
    'Pick the title from {{titles}} that fits {{article}}.',
    'Calculate the average of the numbers in {{numbers}}.',
    'Is {{email}} spam? Answer yes or no.',
  ]);
});

describe("6, material that isn't there", () => {
  flags(6, [
    ['Summarize the report below.', 'the report below', 'once'],
    ['Translate the text above into French.', 'text above', 'once'],
    ['Read the attached contract and list the end dates.', 'attached', 'once'],
    ['Fix the spelling in the following email.', 'the following', 'once'],
    ['Proofread this article.', 'this article'],
  ]);

  leaves(6, [
    `Summarize the report below.\n\n${SALES}`,
    `Summarize this text: ${SALES}`,
    `<email>\n${SALES}\n</email>\n\nSummarize the email above in one sentence.`,
    'Summarize this article: https://example.com/news/bikes',
    'Check the attached file budget.xlsx for empty cells.',
    'Sort the following names:\n- Tom\n- Anna\n- Jan',
    // It comes later.
    'You will get a report. Summarize it in 3 bullets.',
    'I will paste the report below. Wait for it, and summarize it in 3 bullets.',
    "Reply to the user's message in one sentence.",
    // Not about a text to read.
    'Explain what a tax credit is. Keep the answer below 100 words.',
    'Write a letter to my landlord. Above all, be honest.',
    'Write an article about tea for beginners. Give this article a title.',
  ]);

  describe('AC-13: a place for the material counts as material', () => {
    leaves(6, [
      'Summarize the report below.\n\n{{report}}',
      'Summarize the report below.\n\n{{ report }}',
      'Summarize the report below.\n\n{report}',
      'Summarize the report below.\n\n${report}',
      'Summarize the report below.\n\n<<REPORT>>',
      'Summarize the report below.\n\n[REPORT]',
      'Summarize the report below.\n\n$REPORT',
      'Summarize the report below.\n\n[paste the report here]',
      'Summarize the report below.\n\n<report here>',
    ]);
  });

  test.each(['$100', '[1]', '[optional]', '[say which report]'])(
    'AC-13: %s is no place for it',
    (words) => {
      expect(only(6, `Summarize the report below. ${words}`)).toHaveLength(1);
    },
  );

  test.each([
    [
      'attached',
      'Summarize the attached report.',
      "A file can't be seen here. Will you attach it?",
    ],
    [
      'above, with nothing above',
      'Summarize the report above.',
      'Nothing stands above this. Is it earlier in the same chat?',
    ],
  ])('R9: it has its own line for %s', (_, prompt, line) => {
    const [finding] = only(6, prompt, 'once');
    // Which part of the finding has it is up to the tool.
    expect(JSON.stringify(finding)).toContain(line);
  });

  test('AC-9: two texts that are not there are two findings', () => {
    const prompt =
      'Summarize the report below in 3 bullets. Then translate the email below into French.';
    const findings = only(6, prompt);
    expect(findings).toHaveLength(2);
    expect(findings[0].words).toContain('report');
    expect(findings[1].words).toContain('email');
  });
});

describe("7, what to do when it doesn't know", () => {
  flags(7, [
    ['Find the end date in {{contract}}.', ''],
    ['Extract the invoice number from {{invoice}}.', ''],
    ["Answer the customer's question with {{handbook}}.", ''],
    ['List the names from {{minutes}} in a table.', ''],
    ['Compare {{offer_a}} with {{offer_b}} in a table.', ''],
    ['Look up the price of {{product}} in {{catalog}}.', ''],
  ]);

  leaves(7, [
    'Translate {{text}} into Spanish.',
    'Correct the spelling in {{text}}.',
    'Rewrite {{text}} in plain English for new customers.',
    'Shorten {{text}} to 50 words.',
    'Classify {{ticket}} as a bug or a question.',
    'Write a story of 300 words about a lost dog for children of six.',
  ]);

  // The last seven have no "if".
  describe('AC-15: words about what to do without an answer', () => {
    leaves(
      7,
      [
        'If it isn\'t there, write "not found".',
        "If you can't find it, say so.",
        "If you don't know, ask me.",
        'If the date is unclear, leave it empty.',
        'When the date is missing, write a dash.',
        'Give only the date, or else write "unknown".',
        "Don't guess.",
        'Only use what the contract says.',
        'Write N/A for a missing date.',
        'Return null for a date that is not there.',
        'Say so when the contract has no date.',
      ].map((words) => `Find the end date in {{contract}}. ${words}`),
    );
  });

  test('those words in the material close nothing', () => {
    const prompt = `Find the end date in the contract.\n\n<contract>\nIf the date is missing, leave it empty.\n</contract>`;
    expect(only(7, prompt)).toHaveLength(1);
  });
});

describe("8, two instructions that don't go together", () => {
  test.each([
    [
      'Answer {{question}} in one sentence. Explain your answer in detail.',
      ['one sentence', 'in detail'],
    ],
    // 49 is under 50.
    [
      'Answer {{question}} in 49 words. Give a comprehensive answer.',
      ['49 words', 'comprehensive'],
    ],
    [
      'Answer {{question}} in one sentence. Write at least 200 words.',
      ['one sentence', '200 words'],
    ],
    [
      'Summarize {{report}}. Use at most 3 bullets. Use at least 5 bullets.',
      ['at most 3', 'at least 5'],
    ],
    [
      'Return only JSON with the names in {{text}}. Explain your choices.',
      ['only JSON', 'Explain'],
    ],
    [
      'Answer {{question}} with only one word. Say why.',
      ['only one word', 'Say why'],
    ],
    [
      'Give only a table of the risks in {{report}}. Add a note about the method.',
      ['only a table', 'Add a note'],
    ],
    [
      'No bullets. Give the risks in {{report}} as a bullet list.',
      ['No bullets', 'bullet list'],
    ],
    [
      'No lists. Give the risks in {{report}} as a numbered list.',
      ['No lists', 'numbered list'],
    ],
    [
      'Write a formal reply to {{email}}. Keep the tone casual.',
      ['formal', 'casual'],
    ],
    ['Write a formal reply to {{email}}. Use emoji.', ['formal', 'use emoji']],
    [
      "Write a plan from {{brief}}. Don't ask questions. Ask me when something is unclear.",
      ["Don't ask questions", 'Ask me'],
    ],
    [
      'Answer {{question}}. Only use the material. Add what you know about it.',
      ['only use the material', 'Add what you know'],
    ],
    [
      'Answer {{question}}. Only use the material. Use your own knowledge too.',
      ['only use the material', 'your own knowledge'],
    ],
  ])('AC-14: both places are there in %j', (prompt, pair) => {
    const findings = only(8, prompt);
    expect(findings).toHaveLength(1);
    const [finding] = findings;
    expectPlace(prompt, finding);
    // Which of the two comes first is up to the tool.
    const both = [finding.words, finding.other.words].map((words) =>
      words.toLowerCase(),
    );
    for (const words of pair)
      expect(both.some((one) => one.includes(words.toLowerCase()))).toBe(true);
    expect(finding.from).not.toBe(finding.other.from);
  });

  describe('AC-14: nothing when they do go together', () => {
    leaves(8, [
      // Different parts.
      'Give a summary of {{report}} in one sentence, then explain each point in detail.',
      'Write a formal reply to {{email}}, and then a casual message to my team about it.',
      // About how to read or think.
      'Think step by step, then answer {{question}} in one sentence.',
      'Read {{report}} in detail. Then answer {{question}} in one sentence.',
      // Denied.
      "Return only JSON with the names in {{text}}. Don't explain.",
      "Answer {{question}}. Only use the material. Don't use your own knowledge.",
      // In a condition.
      'Return only JSON with the names in {{text}}. If a name is missing, explain why in the field "note".',
      'Answer {{question}} in one sentence. When I ask for more, explain it in detail.',
      // With "each" or "per".
      'Summarize {{report}} in at most 50 words per chapter and at least 200 words in all.',
      'Summarize {{report}} in bullets. Use at most 20 words for each bullet. Use at least 60 words in all.',
      // About the material, or what it has to be changed from.
      'Rewrite the formal letter in {{letter}} in a casual tone.',
      'Turn the bullet list in {{notes}} into text without bullets.',
      // Numbers that do go together, and of different things.
      'Give at least 3 and at most 5 bullets about {{report}}.',
      'Give at least 5 and at most 5 bullets about {{report}}.',
      'Summarize {{report}} in at most 5 bullets and at least 50 words.',
      // Long enough for some detail.
      'Answer {{question}} in 300 words. Explain your answer in detail.',
    ]);
  });

  describe('AC-10: one of the two in material or in an example', () => {
    leaves(8, [
      'Answer in one sentence: what does the email ask?\n\n<email>\nExplain it in detail, in at least 200 words.\n</email>',
      'Return only JSON with the names in {{text}}.\n\n"""\nExplain your choices.\n"""',
      'Write a formal reply to {{email}}.\n\nExample:\nWe keep the tone casual.',
    ]);
  });
});

describe('9, only what not to do', () => {
  flags(9, [
    ['Explain {{topic}}. No bullets.', 'no bullets'],
    ["Explain {{topic}}. Don't use markdown.", 'markdown'],
    ["Describe {{product}}. Don't sound like a robot.", 'like a robot'],
    ['Describe {{product}}. It must not be boring.', 'boring'],
    ['Answer {{question}}. Not too long.', 'not too long'],
    ["Describe {{product}}. Don't be formal.", 'formal'],
  ]);

  leaves(9, [
    // Something else takes its place.
    'Explain {{topic}}. No bullets, write full paragraphs.',
    "Describe {{product}}. Don't be formal. Write as you talk to a friend.",
    'Answer {{question}}. Not too long: at most 80 words.',
    // It can just be left out.
    'Explain {{topic}}. No emoji.',
    "Explain {{topic}}. Don't use exclamation marks.",
    'Describe {{product}}. Don\'t use the word "unique".',
    "Describe {{product}}. Don't mention the price.",
    "Reply to {{email}}. Don't start with a greeting.",
    "Reply to {{email}}. Don't name Anna.",
    // AC-10: in the material.
    'Explain the email.\n\n<email>\nNo bullets, and not too long.\n</email>',
  ]);
});

describe('10, an example that breaks a rule', () => {
  const IN_MAY = 'Sales went up in May.';
  // The words are the example or the rule. The spec doesn't say which, so here they
  // only have to be in the prompt.
  flags(10, [
    // 5 words, where 4 is the most.
    [
      `Summarize {{report}}. Answer with at most 4 words.\n\nExample:\n${IN_MAY}`,
      '',
    ],
    // 21 characters, where 20 is the most.
    [
      `Write a title for {{report}}. Use at most 20 characters.\n\nExample:\n${IN_MAY}`,
      '',
    ],
    [
      `Summarize {{report}} in at most 1 sentence.\n\nExample:\n${IN_MAY} Costs fell.`,
      '',
    ],
    [
      'Summarize {{report}} without bullets.\n\nExample:\n- Sales went up\n- Costs fell',
      '',
    ],
    ['Reply to {{review}}. No emoji.\n\nExample:\nThank you, Anna 🎉', ''],
    [
      'Reply to {{review}}. No exclamation marks.\n\nExample:\nThanks for your kind words!',
      '',
    ],
    [
      'Summarize {{report}} in one line. Start with the word "Summary".\n\nExample:\nIn short, sales went up.',
      '',
    ],
    [
      'Find the names in {{text}}. Return only JSON.\n\nExample:\nThe names are Anna and Tom.',
      '',
    ],
    [
      'Classify {{review}}. Answer with one word.\n\nInput: Great phone, weak battery\nOutput: mostly good but mixed',
      '',
    ],
  ]);

  leaves(10, [
    // Exactly at the limit.
    `Summarize {{report}}. Answer with at most 5 words.\n\nExample:\n${IN_MAY}`,
    `Write a title for {{report}}. Use at most 21 characters.\n\nExample:\n${IN_MAY}`,
    `Summarize {{report}} in at most 2 sentences.\n\nExample:\n${IN_MAY} Costs fell.`,
    'Summarize {{report}} in one line. Start with the word "Summary".\n\nExample:\nSummary: sales went up.',
    // The marks of the code block are no part of the example.
    'Find the names in {{text}}. Return only JSON.\n\nExample:\n```json\n["Anna", "Tom"]\n```',
    // An example that is called bad.
    'Reply to {{review}}. No exclamation marks.\n\nBad example:\nThanks for your kind words!',
    'Summarize {{report}} without bullets.\n\nNot like this:\n- Sales went up\n- Costs fell',
    // The rule is about one answer, and here are two.
    'Classify {{review}}. Answer with one word.\n\nInput: Great phone\nOutput: good\n\nInput: Weak battery\nOutput: bad',
    // The text that goes in doesn't have to keep the rule.
    'Classify {{review}}. Answer with one word. No exclamation marks.\n\nInput: What a great phone this is!\nOutput: good',
    // No rule that can be counted.
    'Reply to {{review}} in a warm tone.\n\nExample:\nThanks for your kind words!',
  ]);
});

describe("11, material that isn't marked", () => {
  const ASK = 'Summarize the text below in 3 bullets.';

  flags(11, [
    // One past the limit.
    [`${ASK}\n\n${prose(301)}`, 'The north grew faster'],
    [
      `Summarize it in 3 bullets.\n\nReport:\n${prose(400)}`,
      'The north grew faster',
    ],
    [
      `Write a reply in 3 sentences.\n\nFrom: Anna\nSubject: The launch\n\n${prose(400)}`,
      'The north grew faster',
    ],
    // A word without spaces is a long text too.
    [`${ASK}\n\n${'a'.repeat(400)}`, 'aaa'],
  ]);

  leaves(11, [
    // Exactly the limit.
    `${ASK}\n\n${prose(300)}`,
    `${ASK}\n\n<text>\n${prose(400)}\n</text>`,
    `${ASK}\n\n"""\n${prose(400)}\n"""`,
    `${ASK}\n\n---\n${prose(400)}\n---`,
    `${ASK}\n\n\`\`\`\n${prose(400)}\n\`\`\``,
    `${ASK}\n\nText:\n---\n${prose(400)}\n---`,
    // A mark in front, and the end of the prompt behind it.
    `${ASK}\n\n## Text\n\n${prose(400)}`,
    `${ASK}\n\n{{text}}`,
    // Background, rules and a role are the visitor's own words.
    `Background: ${prose(400)}\n\nWrite 3 names for our newsletter.`,
    `You are an analyst. ${prose(400)}\n\nWrite 3 names for our newsletter.`,
    `Write 3 names for our newsletter.\n\nRules:\n${'- Use plain words that everybody knows.\n'.repeat(10)}`,
  ]);
});

describe('12, maybe private', () => {
  // None of these is real. The keys are put together here, so that a scanner for
  // secrets doesn't take this file for a leak.
  const GITHUB = 'ghp' + '_EXAMPLE0000EXAMPLE0000EXAMPLE0000';
  const OTHERS =
    "It goes to whoever runs the AI. Take it out if the AI doesn't need it. Safe to paste can help.";
  const SECRET =
    'Whoever gets this prompt can use it. Take it out. If you sent or shared it before, replace it too.';

  test.each([
    ['email', 'maria.lopez@acme-tools.com', OTHERS],
    ['card', '4111 1111 1111 1111', OTHERS],
    ['iban', 'NL91 ABNA 0417 1643 00', OTHERS],
    ['key', GITHUB, SECRET],
  ])('AC-9: 12 finds one of the kind %s', (kind, words, why) => {
    for (const use of ['once', 'again'])
      for (const prompt of [
        `Write a letter about ${words} in 3 sentences.`,
        // In the material too.
        `Summarize the email in 3 bullets.\n\n<email>\nHi, it is ${words} as you asked.\n</email>`,
      ]) {
        const findings = only(12, prompt, use);
        expect(findings).toMatchObject([{ kind, words, why }]);
        expectPlace(prompt, findings[0]);
      }
  });

  test.each([
    // Exactly 6 characters, with a digit and with a sign.
    ['password: abcde1', 'abcde1'],
    ['password: abcde!', 'abcde!'],
    ['Password: hunter22', 'hunter22'],
  ])('AC-9: 12 finds %s', (line, words) => {
    const prompt = `Write a manual of 5 steps for the login.\n${line}`;
    expect(only(12, prompt)).toMatchObject([
      { kind: 'password', words, why: SECRET },
    ]);
  });

  leaves(
    12,
    [
      'info@acme.com',
      'support@acme.com',
      'sales@acme.com',
      'help@acme.com',
      'contact@acme.com',
      'press@acme.com',
      'noreply@acme.com',
      'maria@example.com',
      'maria@example.org',
      'maria@example.net',
      '@maria',
      // Almost one: a wrong check digit, and a wrong check number.
      '4111 1111 1111 1112',
      'GB82 WEST 1234 5698 7654 33',
      'maria at acme.com',
      // 5 characters, no digit or sign, and a word that is too short.
      'password: abc1!',
      'password: secret',
      'password: see the vault',
    ].map((words) => `Write 3 sentences about this line:\n${words}`),
  );

  test('AC-9: each place is a finding, in the order of the text', () => {
    const prompt =
      'Write a reply to tom@acme.com and anna@acme.com in 3 sentences.';
    expect(only(12, prompt).map(({ words }) => words)).toEqual([
      'tom@acme.com',
      'anna@acme.com',
    ]);
  });
});

// At least one prompt for each finding.
const EACH = {
  1: TAX_LAWYER,
  2: 'Summarize {{report}} in 5 bullets. Another thing: write a job ad for a nurse.',
  3: 'Write a friendly reply to {{email}}.',
  4: 'Write an article about electric bikes in 800 words.',
  5: 'Explain what went wrong in {{incident}}.',
  6: 'Summarize the report below.',
  7: 'Find the end date in {{contract}}.',
  8: 'Answer {{question}} in one sentence. Explain your answer in detail.',
  9: 'Explain {{topic}}. No bullets.',
  10: 'Reply to {{review}}. No exclamation marks.\n\nExample:\nThanks for your kind words!',
  11: `Summarize the text below in 3 bullets.\n\n${prose(400)}`,
  12: 'Write a letter to tom@acme.com in 3 sentences.',
};

const WHY = {
  1: 'The AI has to guess what you want.',
  2: "Two results in one answer are harder to check. If they don't need each other, use two prompts.",
  3: 'You and the AI can read it in two ways. Say how you would measure it, or show an example.',
  4: 'The same text can be right for a new customer and wrong for your director.',
  5: 'You can get another form each time.',
  6: 'The AI can make up what it says, and not tell you.',
  7: "Without it, an AI more often makes something up. It helps, and doesn't stop it.",
  8: "The AI can't follow both, and you don't know which one it will follow.",
  9: "It says what you don't want. Say what you want in its place.",
  10: 'An AI copies the form of an example. When your example and your rule differ, you can get either one.',
  11: 'An instruction in the material can be taken for yours. Marks help, and they are not a lock.',
};

describe('what every finding has', () => {
  test.each(KINDS)(
    'AC-9: %i has its id, its name and its words to add',
    (nr, id, name, hasAdd) => {
      const [finding] = only(nr, EACH[nr]);
      expect(finding).toMatchObject({ nr, id, name });
      if (nr in WHY) expect(finding.why).toBe(WHY[nr]);
      expect(finding.add !== '').toBe(hasAdd);
    },
  );

  test('R9: finding 5 says something else for a one-time question', () => {
    const prompt = EACH[5];
    expect(only(5, prompt, 'once')[0].why).toBe(
      'You can get another form than you need.',
    );
  });

  test('they come in the order of R9, and then in that of the text', () => {
    const prompt = `Write a friendly and engaging article about {{topic}}. No bullets. Mail it to tom@acme.com. ${EACH[6]}`;
    const order = see(prompt).map(({ nr, from }) => [nr, from ?? 0]);
    expect(order.length).toBeGreaterThan(4);
    expect(order).toEqual(
      order.toSorted(([a, from], [b, other]) => a - b || from - other),
    );
  });
});

describe('a one-time question', () => {
  test.each([
    'What does a product owner do?',
    'Write a haiku about Monday',
    'Is it a good idea to learn Python before SQL?',
  ])('AC-11: nothing is found in %j', (prompt) => {
    expect(see(prompt, 'once')).toEqual([]);
    expect(isShortRequest(prompt)).toBe(true);
  });

  // 25 words, and 26 with "very".
  const WORDS_25 =
    'Explain how a heat pump works and why it costs less to run than a gas boiler when the weather outside gets cold in winter';
  const WORDS_26 = WORDS_25.replace('cold', 'very cold');

  test('AC-11: 25 words is short, and 26 is not', () => {
    expect(isShortRequest(WORDS_25)).toBe(true);
    expect(isShortRequest(WORDS_26)).toBe(false);
    expect(only(5, WORDS_25, 'once')).toEqual([]);
    expect(only(5, WORDS_26, 'once')).toHaveLength(1);
    // Used again, it is never too short to ask.
    expect(only(5, WORDS_25, 'again')).toHaveLength(1);
  });

  test('AC-11: with material it is not a short request', () => {
    const prompt = `Write a friendly reply.\n\n<email>\n${SALES}\n</email>`;
    expect(isShortRequest(prompt)).toBe(false);
    expect(only(3, prompt, 'once')).toHaveLength(1);
  });

  test('R9: 3 and 4 are left out of a short request too', () => {
    const prompt = 'Write a short article about electric bikes.';
    expect(numbers(prompt, 'once')).toEqual([]);
    expect(numbers(prompt, 'again')).toEqual(expect.arrayContaining([3, 4]));
  });

  test.each([7, 8, 9, 10, 11])(
    'AC-12: %i is only for a prompt that is used again',
    (nr) => {
      expect(only(nr, EACH[nr], 'again')).toHaveLength(1);
      expect(only(nr, EACH[nr], 'once')).toEqual([]);
    },
  );

  test.each([1, 2, 6, 12])('%i is there for both', (nr) => {
    expect(only(nr, EACH[nr], 'again')).toHaveLength(1);
    expect(only(nr, EACH[nr], 'once')).toHaveLength(1);
  });

  test('with nothing chosen it is read as a one-time question', () => {
    for (const prompt of Object.values(EACH))
      expect(see(prompt, '')).toEqual(see(prompt, 'once'));
  });
});

describe('prompts with nothing to look at', () => {
  test.each([
    // The layout under "Exports" in the spec.
    'Summarize the report between the tags for our board, in 5 bullets of at most 20 words.\nUse only what the report says. If something important is missing in it, say what in one line at the end.\n\n<report>\n{{report}}\n</report>',
    'Translate the text between the tags into Spanish.\n\n<text>\n{{text}}\n</text>',
    'Classify the ticket as "bug", "question" or "wish". Answer with one word.\n\n<ticket>\n{{ticket}}\n</ticket>\n\nInput: The button does nothing\nOutput: bug',
  ])('%j', (prompt) => {
    expect(see(prompt)).toEqual([]);
  });

  test.each(['=SUM(A1:A3)', '🎉🎉🎉', '<script>alert(1)</script>', '\r\n\r\n'])(
    'AC-7: %j is only read, and every place is right',
    (prompt) => {
      for (const finding of see(prompt)) expectPlace(prompt, finding);
    },
  );
});
