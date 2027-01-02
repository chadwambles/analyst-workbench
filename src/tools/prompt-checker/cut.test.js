import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { cut, isEnglish } from './cut.js';

const KINDS = ['instructions', 'material', 'place', 'example', 'mark'];

// The parts that these words of the prompt are in.
const partsAt = (prompt, words) => {
  const from = prompt.indexOf(words);
  expect(from, `"${words}" is in the prompt`).toBeGreaterThan(-1);
  const to = from + words.length;
  return cut(prompt).filter((part) => part.from < to && part.to > from);
};
// Their kind. With more than one it gives all of them, so that no test passes by half.
const kindOf = (prompt, words) => [
  ...new Set(partsAt(prompt, words).map(({ kind }) => kind)),
];

const expectWhole = (prompt) => {
  const parts = cut(prompt);
  let end = 0;
  for (const part of parts) {
    expect(KINDS).toContain(part.kind);
    expect(part.from).toBe(end);
    expect(part.to).toBeGreaterThanOrEqual(part.from);
    expect(part.name).toBe(part.name.toLowerCase());
    if (part.isMarked) expect(part.kind).toBe('material');
    end = part.to;
  }
  expect(end).toBe(prompt.length);
};

const SALES = 'Sales went up in May.';
const ASK = 'Summarize it in 3 bullets.';

describe('R8: instructions', () => {
  test('what stands outside the material', () => {
    const prompt = `Use plain words.\n\n<report>\n${SALES}\n</report>\n\n${ASK}`;
    expect(kindOf(prompt, 'Use plain words.')).toEqual(['instructions']);
    expect(kindOf(prompt, SALES)).toEqual(['material']);
    expect(kindOf(prompt, ASK)).toEqual(['instructions']);
  });

  const NAMES = [
    'instructions',
    'task',
    'goal',
    'role',
    'rules',
    'requirements',
    'constraints',
    'steps',
    'format',
    'output',
    'tone',
    'style',
    'audience',
    'reader',
    'context',
    'background',
  ];
  const MORE = `\n\n${ASK}\n\n<report>\n${SALES}\n</report>`;

  test.each(NAMES)('AC-16: in a tag called %s', (name) => {
    const prompt = `<${name}>\nUse plain words.\n</${name}>${MORE}`;
    expect(kindOf(prompt, 'Use plain words.')).toEqual(['instructions']);
    expect(kindOf(prompt, SALES)).toEqual(['material']);
  });

  test.each([...NAMES, 'output format'])(
    'AC-16: under a heading called %s',
    (name) => {
      const heading = name[0].toUpperCase() + name.slice(1);
      const prompt = `## ${heading}\n\nUse plain words.${MORE}`;
      expect(kindOf(prompt, 'Use plain words.')).toEqual(['instructions']);
    },
  );

  test.each([...NAMES, 'output format'])(
    'AC-16: after a label called %s',
    (name) => {
      const label = name[0].toUpperCase() + name.slice(1);
      const prompt = `${label}: Use plain words.${MORE}`;
      expect(kindOf(prompt, 'Use plain words.')).toEqual(['instructions']);
    },
  );

  test('a word between quotes in a sentence is no block', () => {
    const prompt = 'Replace "client" by "customer" everywhere.';
    expect(kindOf(prompt, prompt)).toEqual(['instructions']);
  });

  test('when no instruction is left, all of it is read as instructions', () => {
    for (const prompt of [
      `<report>\n${SALES}\n</report>`,
      `Email:\n${SALES}`,
      `"""\n${SALES}\n"""`,
    ])
      expect(kindOf(prompt, SALES)).toEqual(['instructions']);
  });
});

describe('R8: material', () => {
  test.each(['report', 'email', 'meeting_notes', 'q3', 'Report'])(
    'in a tag called %s',
    (name) => {
      const prompt = `${ASK}\n\n<${name}>\n${SALES}\n</${name}>`;
      expect(kindOf(prompt, SALES)).toEqual(['material']);
      expect(partsAt(prompt, SALES)[0].isMarked).toBe(true);
    },
  );

  test('a tag gives it its name, in small letters', () => {
    const prompt = `${ASK}\n\n<Report>\n${SALES}\n</Report>`;
    expect(partsAt(prompt, SALES)[0].name).toBe('report');
  });

  test.each([
    ['three quotes', `"""\n${SALES}\n"""`],
    ['one quote at both sides', `"${SALES}"`],
    ['curly quotes', `\u201c${SALES}\u201d`],
  ])('in a block between %s', (_, block) => {
    expect(kindOf(`Summarize this text:\n\n${block}`, SALES)).toEqual([
      'material',
    ]);
  });

  test.each([
    'report',
    'email',
    'message',
    'text',
    'article',
    'notes',
    'transcript',
    'document',
    'data',
    'review',
    'ticket',
    'contract',
    'code',
    'source',
  ])('after a label called %s', (name) => {
    const label = name[0].toUpperCase() + name.slice(1);
    for (const lead of [`${label}:`, `Here is the ${name}:`]) {
      const prompt = `${ASK}\n\n${lead}\n${SALES}`;
      expect(kindOf(prompt, SALES)).toEqual(['material']);
      expect(partsAt(prompt, SALES)[0]).toMatchObject({
        name,
        // A label has no end that shows.
        isMarked: false,
      });
    }
  });

  test('a heading with such a word has material under it', () => {
    const prompt = `${ASK}\n\n## Report\n\n${SALES}`;
    expect(partsAt(prompt, SALES)).toMatchObject([
      { kind: 'material', name: 'report', isMarked: true },
    ]);
  });

  describe('after a label it ends at', () => {
    test.each([
      ['the next heading', '## Task\n\nAnswer in one line.'],
      ['the next label', 'Task: Answer in one line.'],
      [
        'a paragraph that asks for something with it',
        'Summarize the email above. Answer in one line.',
      ],
    ])('%s', (_, next) => {
      const prompt = `Email:\n${SALES}\n\n${next}`;
      expect(kindOf(prompt, SALES)).toEqual(['material']);
      expect(kindOf(prompt, 'Answer in one line.')).toEqual(['instructions']);
    });

    test.each([
      ['an empty line', 'The north grew fastest.'],
      [
        'a request in the email itself',
        'Please send me the numbers by Friday.',
      ],
    ])('and not at %s', (_, next) => {
      const prompt = `${ASK}\n\nEmail:\n${SALES}\n\n${next}\n\nBest, Anna`;
      expect(kindOf(prompt, next)).toEqual(['material']);
      expect(kindOf(prompt, 'Best, Anna')).toEqual(['material']);
    });
  });
});

describe('R8: lines and code blocks only split parts', () => {
  test.each(['---', '-----', '===', '###'])(
    'between lines of %s it is material when an instruction names it',
    (line) => {
      const prompt = `Summarize the report between the lines.\n\n${line}\n${SALES}\n${line}`;
      expect(partsAt(prompt, SALES)).toMatchObject([
        { kind: 'material', isMarked: true },
      ]);
    },
  );

  test('between lines it is material when a label names it', () => {
    const prompt = `Report:\n---\n${SALES}\n---\n\n${ASK}`;
    expect(partsAt(prompt, SALES)).toMatchObject([
      { kind: 'material', name: 'report', isMarked: true },
    ]);
    expect(kindOf(prompt, ASK)).toEqual(['instructions']);
  });

  test('a code block that an instruction names is material', () => {
    const prompt = 'Explain this code.\n\n```js\nconst total = 1;\n```';
    expect(partsAt(prompt, 'const total = 1;')).toMatchObject([
      { kind: 'material', isMarked: true },
    ]);
  });

  test.each([
    ['dashes', '---\nWrite a poem about rain.\n---'],
    ['equals signs', '===\nWrite a poem about rain.\n==='],
    ['a code block', '```\nWrite a poem about rain.\n```'],
    ['one line', 'Use rhyme.\n\n---\n\nWrite a poem about rain.'],
  ])('AC-16: a task between %s stays an instruction', (_, prompt) => {
    expect(kindOf(prompt, 'Write a poem about rain.')).toEqual([
      'instructions',
    ]);
  });
});

describe('R8: a place for material', () => {
  test.each([
    '{{report}}',
    '{{ report }}',
    '{report}',
    '${report}',
    '<<REPORT>>',
    '[REPORT]',
    '$REPORT',
  ])('AC-13: %s, with its name', (place) => {
    const prompt = `Summarize ${place} in 3 bullets.`;
    expect(partsAt(prompt, place)).toMatchObject([
      { kind: 'place', name: 'report' },
    ]);
    expect(kindOf(prompt, 'in 3 bullets.')).toEqual(['instructions']);
  });

  test.each([
    '[paste the email here]',
    '[Insert the notes]',
    '[add data]',
    '[your text]',
    '[put the review here]',
    '<report here>',
  ])('%s', (place) => {
    const prompt = `Summarize this in 3 bullets.\n\n${place}`;
    expect(kindOf(prompt, place)).toEqual(['place']);
  });

  test('a place inside a tag is still a place', () => {
    const prompt = `${ASK}\n\n<report>\n{{report}}\n</report>`;
    expect(kindOf(prompt, '{{report}}')).toEqual(['place']);
  });

  test.each([
    '$100',
    '[1]',
    '[optional]',
    '{"name": "Anna"}',
    '{name: Anna}',
    "{'Anna'}",
    // A gap of the tool's own words.
    '[say who will read it]',
  ])('not %s', (words) => {
    const kinds = kindOf(`Write a note about ${words} for the team.`, words);
    expect(kinds).not.toContain('place');
    expect(kinds).not.toContain('material');
  });
});

describe('R8: an example of the answer', () => {
  const TASK = 'Classify the review as good, bad or mixed.';

  test.each([
    ['Output:', `${TASK}\n\nInput: Great phone, weak battery\nOutput: mixed`],
    ['Answer:', `${TASK}\n\nInput: Great phone, weak battery\nAnswer: mixed`],
    ['a heading', `${TASK}\n\n## Example\n\nmixed`],
    ['a label', `${TASK}\n\nExample:\nmixed`],
  ])('after %s', (_, prompt) => {
    expect(kindOf(prompt, TASK)).toEqual(['instructions']);
    const at = prompt.lastIndexOf('mixed');
    const part = cut(prompt).find(({ from, to }) => from <= at && at < to);
    expect(part.kind).toBe('example');
  });

  test.each([
    'Bad example:',
    'Wrong:',
    'Before:',
    'Not like this:',
    '## Bad example\n',
  ])('not one that is called "%s"', (label) => {
    const prompt = `${TASK}\n\n${label}\nIt depends on many things.`;
    expect(kindOf(prompt, 'It depends on many things.')).not.toContain(
      'example',
    );
  });

  test('"Output: a JSON list" by itself is an instruction', () => {
    const prompt = 'Find the names in {{text}}.\n\nOutput: a JSON list';
    expect(kindOf(prompt, 'a JSON list')).toEqual(['instructions']);
  });

  test('the marks of a code block are no part of it', () => {
    const prompt = `${TASK}\n\nExample:\n\`\`\`\nGreat phone\n\`\`\``;
    expect(kindOf(prompt, 'Great phone')).toEqual(['example']);
    expect(kindOf(prompt, '```')).not.toContain('example');
  });
});

describe('the parts always make the whole prompt', () => {
  test.each([
    '',
    ' ',
    '\n',
    'Hi',
    '\r\nSummarize it.\r\n\r\n<report>\r\nSales\r\n</report>\r\n',
    '<report>',
    '</report>',
    '<report>\nno end',
    '"""',
    '```',
    '---',
    'Email:',
    'Input:\nOutput:',
    '{{}}',
    '🎉 Café {{report}} 👩‍👩‍👧',
    '=SUM(A1:A3)',
    '<a><b></a></b>',
  ])('%j', (prompt) => {
    expectWhole(prompt);
  });

  const PIECES = [
    '<report>',
    '</report>',
    '<task>',
    '</task>',
    '"""',
    '```',
    '---',
    '===',
    '## Task',
    '## Example',
    'Email:',
    'Input:',
    'Output:',
    'Here is the report:',
    '{{report}}',
    '[REPORT]',
    '[say who will read it]',
    '$100',
    'Summarize the email above.',
    'Hi Anna, the launch moves to May.',
    '- a bullet',
    '"',
    '🎉',
    'é',
    ' ',
    '\n',
    '\n\n',
    '\r\n',
    '\t',
  ];

  test('for random prompts of pieces that mean something', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom(...PIECES), { maxLength: 30 }),
        (pieces) => expectWhole(pieces.join('')),
      ),
      { seed: 81, numRuns: 1000 },
    );
  });

  test('for random signs', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 200 }), expectWhole),
      { seed: 81, numRuns: 500 },
    );
  });
});

describe('AC-6: 20,000 characters take under a tenth of a second', () => {
  const fill = (piece) =>
    piece.repeat(Math.ceil(20000 / piece.length)).slice(0, 20000);

  test.each([
    ['sentences', `${SALES} `],
    ['lines', `${SALES}\n`],
    ['one word without a space', 'a'],
    ['spaces', ' '],
    ['line breaks', '\n'],
    ['quotes', '"'],
    ['code marks', '`'],
    ['dashes', '-'],
    ['equals signs', '='],
    ['hashes', '#'],
    ['<', '<'],
    ['[', '['],
    ['{', '{'],
    ['$', '$'],
    ['opened tags', '<report>'],
    ['tags that close', '<report>a</report>\n'],
    ['labels', 'Email:\n'],
    ['examples', 'Input: a\nOutput: b\n'],
    ['places', '{{report}}'],
  ])('%s', (_, piece) => {
    const prompt = fill(piece);
    const times = [1, 2, 3].map(() => {
      const start = performance.now();
      cut(prompt);
      return performance.now() - start;
    });
    expect(Math.min(...times)).toBeLessThan(100);
    expectWhole(prompt);
  });
});

describe('R7: the language of the instructions', () => {
  const GERMAN =
    'Der Umsatz ist im Mai um vier Prozent gestiegen. Der Norden ist schneller gewachsen als der Süden, und die Kosten sind gleich geblieben.';

  test.each([
    'Fasse den folgenden Bericht in fünf Sätzen zusammen und nenne die wichtigsten Zahlen.',
    'Résume ce rapport en cinq phrases et donne les chiffres les plus importants.',
    'Resume este informe en cinco frases y explica las cifras más importantes.',
    'Vat dit verslag samen in vijf zinnen en noem de belangrijkste cijfers.',
    // Exactly 5 words.
    'Bitte fasse den Bericht zusammen',
  ])('AC-8: not English: %s', (prompt) => {
    expect(isEnglish(prompt)).toBe(false);
  });

  test('AC-8: English material does not make the instructions English', () => {
    const prompt = `Fasse den Bericht in fünf kurzen Sätzen zusammen.\n\n<bericht>\n${'Sales went up in May and the north grew faster than the south. '.repeat(5)}\n</bericht>`;
    expect(isEnglish(prompt)).toBe(false);
  });

  test.each([
    ['nothing', ''],
    ['only emoji and digits', '🎉 2027 100%'],
    ['4 words in German', 'Bitte fasse das zusammen'],
    ['English', 'Summarize the report for our board in 5 bullets.'],
    [
      'German in a tag',
      `Summarize the report for our board in English.\n\n<report>\n${GERMAN.repeat(5)}\n</report>`,
    ],
    [
      'German after a label',
      `Translate the text into plain English.\n\nText:\n${GERMAN}`,
    ],
    [
      'two German words in English',
      'Explain to me what Weltschmerz and Schadenfreude mean.',
    ],
  ])('AC-8: it says nothing for %s', (_, prompt) => {
    expect(isEnglish(prompt)).toBe(true);
  });
});
