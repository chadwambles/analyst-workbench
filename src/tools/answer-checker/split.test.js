import { describe, expect, test } from 'vitest';
import { claimsIn, sayWhy, sentencesIn } from './split.js';

const claimsOf = (answer) => claimsIn(answer).claims;
const textsOf = (answer) => sentencesIn(answer).map(({ text }) => text.trim());
const kindsOf = (answer) => sentencesIn(answer).map(({ kind }) => kind);
const withoutSpaces = (text) => text.replace(/\s/g, '');

// A sentence, and why it is a claim. It can have another reason too.
const COMES_UP = {
  number: [
    'The museum opened in 1987.',
    'Of all visitors, 62% stayed.',
    'The repair cost $1.2 million.',
    'The door closes at 17:30.',
    'The café sold 3,500 cups of tea.',
    'The work started on 29 February 2024.',
    'It was -5 degrees at night.',
    'It had 0 visitors.',
  ],
  name: [
    'The prize went to Maria Lopez.',
    'The book was written by Tolkien.',
    'She studied history at Oxford.',
    'The song was written by Élodie.',
  ],
  quote: [
    'The guide calls it "a very quiet place".',
    'The guide calls it "a quiet place for young families".',
    'The guide calls it \u201ca very quiet place\u201d.',
  ],
  source: [
    'According to the city, the bridge is safe.',
    'A study found that tea helps.',
    'Research shows that sleep helps.',
    'Walker (2017) says that sleep helps.',
    'Sleep helps, see doi:10.1000/182.',
    'The book has ISBN 978-3-16-148410-0.',
    'Sleep helps the memory [1].',
  ],
  link: [
    'Read more on https://example.com/a.b/page.',
    'Read more on http://example.com.',
    'Read more on www.example.com.',
    'Read [the report](https://example.com/report).',
  ],
  word: [
    'The door is always open.',
    'The door is never locked.',
    'It has all the keys.',
    'In the end, none of the doors is locked.',
    'In this house, every door has a key.',
    'It has only a small door.',
    'She was the first to arrive.',
    'He was the last to leave.',
    'It is the largest door in town.',
    'This is the best way in.',
    'In this town, most doors are wooden.',
    'It is a proven method.',
    'The result is guaranteed.',
  ],
};

// Nothing in these can be checked by the rules of R8.
const STAYS_OUT = {
  number: [
    'The museum has a garden.',
    'The visitors stayed for a long time.',
    'The repair was expensive.',
  ],
  name: [
    'The prize went to a young painter.',
    'Maria liked the garden.',
    'The book was written by a teacher.',
    'After lunch I asked the team.',
  ],
  quote: [
    'The guide calls it "a quiet place".',
    'The guide calls it "quiet".',
    'The guide calls it a very quiet place.',
  ],
  source: [
    'The students study at night.',
    'She did some research in the garden.',
    'The river starts in the hills.',
  ],
  link: [
    'The link is on the page.',
    'The website is down.',
    'The page about doors is long.',
  ],
  word: [
    'The ball is in the hall.',
    'The room was almost empty.',
    'They wear everyday clothes.',
    'Nevertheless the door opens.',
  ],
};

const cases = (table) =>
  Object.entries(table).flatMap(([why, sentences]) =>
    sentences.map((sentence) => [why, sentence]),
  );

describe('AC-6: what comes up as a claim', () => {
  test.each(cases(COMES_UP))('AC-6 a %s comes up: %s', (why, sentence) => {
    const claims = claimsOf(sentence);
    expect(claims.map(({ text }) => text)).toEqual([sentence]);
    expect(claims[0].why).toContain(why);
  });

  test.each(cases(STAYS_OUT))(
    'AC-6 without a %s it stays out: %s',
    (why, sentence) => {
      expect(claimsOf(sentence)).toEqual([]);
    },
  );

  test.each([
    ['The museum opened in 1987.', ['number']],
    ['The door is always open.', ['word']],
    ['The prize went to Maria Lopez.', ['name']],
  ])('AC-6 only the reason that is there is given: %s', (sentence, why) => {
    expect(claimsOf(sentence)[0].why).toEqual(why);
  });

  test('AC-6 a sentence can come up for more than one reason', () => {
    const [{ why }] = claimsOf('According to a study, 62 percent stayed.');
    expect([...why].sort()).toEqual(['number', 'source']);
  });

  test('AC-6 the line next to a claim says why it came up', () => {
    expect(sayWhy(['number', 'source'])).toBe('It has a number and a source.');
    expect(sayWhy(['number'])).toBe('It has a number.');
  });

  test('AC-6 from is the place of the claim in the answer', () => {
    const answer = 'The garden is quiet. The museum opened in 1987.';
    const [claim] = claimsOf(answer);
    expect(claim.text).toBe('The museum opened in 1987.');
    expect(answer.slice(claim.from)).toBe('The museum opened in 1987.');
  });
});

describe('AC-6: first, last, next and only if', () => {
  test.each([
    ['First, open the door.'],
    ['Last, close the door.'],
    ['Next, turn the key.'],
    ['Use the key only if the door is closed.'],
  ])('AC-6 these words do not count in: %s', (sentence) => {
    expect(claimsOf(sentence)).toEqual([]);
  });

  test.each([
    ['First, always close the door.'],
    ['The first door is open.'],
    ['Use only the small key.'],
  ])('AC-6 a word still counts in: %s', (sentence) => {
    expect(claimsOf(sentence).map(({ why }) => why)).toEqual([['word']]);
  });
});

describe('AC-6: headings, questions, greetings and code', () => {
  test.each([
    ['a heading', '## The history'],
    ['a heading with a word such as best', '## The best doors'],
    ['a heading with a name', '## The prize of Maria Lopez'],
    ['a question', 'Is the door open?'],
    ['a question with a word such as best', 'Is it the best door?'],
    ['a question with a name', 'Did you ask Maria Lopez?'],
    ['a greeting', 'Hi there!'],
    ['a code block', '```\nlimit = 2014\n```'],
  ])('AC-6 %s stays out', (name, answer) => {
    expect(claimsOf(answer)).toEqual([]);
  });

  test.each([
    ['a heading with a year', '## The museum since 1987', 'since 1987'],
    ['a heading with a percentage', '## How 62% stayed', '62%'],
    ['a question with a year', 'Did it open in 1987?', 'in 1987?'],
    ['a question with a number', 'Did 40 people come?', '40 people'],
  ])('AC-6 %s comes up', (name, answer, part) => {
    const claims = claimsOf(answer);
    expect(claims).toHaveLength(1);
    expect(claims[0].text).toContain(part);
    expect(claims[0].why).toContain('number');
  });

  test('AC-6 each piece has its kind', () => {
    const answer = [
      'Hi there!',
      '## The history',
      'The garden is quiet. Is the door open?',
      '- Open the door',
      '```\nlimit = 2014\n```',
    ].join('\n\n');
    expect(kindsOf(answer)).toEqual([
      'greeting',
      'heading',
      'sentence',
      'question',
      'item',
      'code',
    ]);
  });
});

describe('AC-7: where a sentence ends', () => {
  test.each([
    ['Dr.', 'We met Dr. Lee in the park.'],
    ['e.g.', 'Bring a snack, e.g. Bread or cheese.'],
    ['i.e.', 'Use the side door, i.e. The green one.'],
    ['approx.', 'The walk takes approx. 20 minutes.'],
    ['a single letter', 'The book is by J. Smith from the city.'],
    ['a number', 'The river is 3.5 miles long.'],
    ['a link', 'See https://example.com/a.b/c.html for the map.'],
    ['a link without https', 'See www.example.com for the map.'],
    ['No. with a digit after it', 'Take bus No. 7 to the museum.'],
  ])('AC-7 a period in %s ends no sentence', (name, sentence) => {
    expect(textsOf(`${sentence} It rained.`)).toEqual([sentence, 'It rained.']);
  });

  test('AC-7 "No." without a digit after it ends a sentence', () => {
    expect(textsOf('No. That is another door.')).toEqual([
      'No.',
      'That is another door.',
    ]);
  });

  test('AC-7 a period, a question mark and an exclamation mark end a sentence', () => {
    expect(textsOf('It rained. Was it cold? It was!')).toEqual([
      'It rained.',
      'Was it cold?',
      'It was!',
    ]);
  });

  test('AC-7 an empty line ends a sentence', () => {
    const texts = ['The museum opened in 1987', 'It closed in 1999'];
    expect(textsOf(texts.join('\n\n'))).toEqual(texts);
    expect(textsOf(texts.join('\r\n\r\n'))).toEqual(texts);
  });

  test('AC-7 the same sentence twice is two pieces', () => {
    expect(textsOf('It rained. It rained.')).toEqual([
      'It rained.',
      'It rained.',
    ]);
  });
});

describe('AC-6: lists and tables', () => {
  test('AC-6 an item of a list is a sentence of its own', () => {
    const answer = '- Open the door\n- The museum opened in 1987\n- Go in';
    expect(kindsOf(answer)).toEqual(['item', 'item', 'item']);
    expect(claimsOf(answer).map(({ text }) => text)).toEqual([
      'The museum opened in 1987',
    ]);
  });

  test('AC-6 the number in front of an item does not count', () => {
    expect(claimsOf('1. Open the door.\n2. Close the door.')).toEqual([]);
    expect(
      claimsOf('1. Open the door.\n2. It opened in 1987.').map(
        ({ text }) => text,
      ),
    ).toEqual(['It opened in 1987.']);
  });

  const TABLE = [
    '| Region | Stayed |',
    '| --- | --- |',
    '| North | 62% |',
    '| South | unknown |',
  ].join('\n');

  test('AC-6 a row of a table is one claim, with the headings in front', () => {
    expect(claimsOf(TABLE)).toMatchObject([
      { text: 'Region: North. Stayed: 62%.', why: ['number'] },
    ]);
  });

  test('AC-6 each row of a table is a piece', () => {
    const rows = sentencesIn(TABLE).filter(({ kind }) => kind === 'row');
    expect(rows.map(({ text }) => text)).toEqual(
      expect.arrayContaining([
        'Region: North. Stayed: 62%.',
        'Region: South. Stayed: unknown.',
      ]),
    );
  });
});

describe('AC-6: small and odd answers', () => {
  test.each([
    ['nothing', ''],
    ['spaces', '   '],
    ['empty lines', '\n\r\n\n'],
  ])('AC-6 %s gives no pieces and no claims', (name, answer) => {
    expect(sentencesIn(answer)).toEqual([]);
    expect(claimsIn(answer)).toEqual({ claims: [], more: 0, moreFrom: '' });
  });

  test.each([
    ['=', '=A1 gives 5 as the answer.'],
    ['+', '+5 points were given.'],
    ['-', '-5 degrees was measured.'],
    ['@', '@anna wrote 3 books.'],
    ['an emoji', '🎉 It opened in 1987.'],
    ['an accent', 'Élodie wrote 3 books.'],
  ])('AC-6 a claim that starts with %s is kept whole', (name, sentence) => {
    expect(claimsOf(sentence).map(({ text }) => text)).toEqual([sentence]);
  });
});

describe('AC-8: long sentences and many of them', () => {
  // 26 characters: "In 1987 it was wide open, ".
  const PART = 'In 1987 it was wide open, ';
  const sentenceOf = (length) =>
    `${PART.repeat(200)
      .slice(0, length - 4)
      .trimEnd()
      .padEnd(length - 4, 'x')}end.`;

  test('AC-8 a sentence of 1,000 characters is one claim', () => {
    const sentence = sentenceOf(1000);
    expect(sentence).toHaveLength(1000);
    expect(claimsOf(sentence).map(({ text }) => text)).toEqual([sentence]);
  });

  test('AC-8 a sentence of 1,001 characters is two claims', () => {
    expect(claimsOf(sentenceOf(1001))).toHaveLength(2);
  });

  test.each([
    ['with commas', sentenceOf(2500)],
    ['with only spaces', `It had ${'40 doors and '.repeat(200)}a roof.`],
    ['without a space', `It is ${'x1'.repeat(1250)}.`],
  ])('AC-8 a long sentence %s is cut, and nothing is lost', (name, text) => {
    const parts = claimsOf(text).map((claim) => claim.text);
    expect(parts.length).toBeGreaterThan(2);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(1000);
    expect(withoutSpaces(parts.join(''))).toBe(withoutSpaces(text));
  });

  test('AC-8 a long sentence is cut at a comma or a space', () => {
    const words = new Set(PART.trim().replace(',', '').split(' '));
    const text = `${PART.repeat(90)}open.`;
    for (const claim of claimsOf(text)) {
      for (const word of claim.text.match(/[a-z0-9]+/gi)) {
        expect(words).toContain(word);
      }
    }
  });

  const rooms = (count) =>
    Array.from({ length: count }, (_, nr) => `Room ${nr + 1} is open.`);

  test('AC-8 200 claims all come', () => {
    const found = claimsIn(rooms(200).join(' '));
    expect(found.claims).toHaveLength(200);
    expect(found).toMatchObject({ more: 0, moreFrom: '' });
  });

  test.each([
    [201, 1],
    [250, 50],
  ])('AC-8 of %i claims the first 200 come', (count, more) => {
    const all = rooms(count);
    const found = claimsIn(all.join(' '));
    expect(found.claims.map(({ text }) => text)).toEqual(all.slice(0, 200));
    expect(found.more).toBe(more);
    expect(found.moreFrom).toContain('Room 201');
  });

  test('AC-8 sentences that are no claim do not count for the 200', () => {
    const answer = rooms(200).join(' It rained. ');
    expect(claimsIn(answer)).toMatchObject({ more: 0, moreFrom: '' });
    expect(claimsOf(answer)).toHaveLength(200);
  });
});

describe('AC-6: no letter is lost', () => {
  // The same answers on every run.
  const randomFrom = (start) => {
    let seed = start;
    return () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
  };

  // Every letter is in one piece, and the pieces are in order.
  const expectAllLetters = (answer) => {
    const times = new Array(answer.length).fill(0);
    let last = 0;
    for (const { from, to } of sentencesIn(answer)) {
      expect(from, answer).toBeGreaterThanOrEqual(last);
      expect(to, answer).toBeGreaterThan(from);
      for (let at = from; at < to; at += 1) times[at] += 1;
      last = to;
    }
    const wrong = [...answer.matchAll(/\p{L}/gu)]
      .filter(({ index }) => times[index] !== 1)
      .map(({ index }) => answer.slice(index, index + 20));
    expect(wrong, answer).toEqual([]);
  };

  const BLOCKS = [
    'Hi there!',
    '## The museum since 1987',
    'We met Dr. Lee, e.g. at the museum. It rained!',
    'Is it 3.5 miles? See https://example.com/a.b?c=d. Then go.',
    '- Open the door\n- Bring 3 keys\n  - The small one',
    '1. Open the door.\n2. Close it. Then wait.',
    '| Region | Stayed |\n| --- | --- |\n| North | 62% |\n| South | |',
    '```\nlimit = 2014. Next = 3\n```',
    'The guide calls it "a quiet place. Really quiet" and **safe**.',
    'Le café d\u2019Élodie 🎉 opened\r\nin 1987',
    'x'.repeat(1200),
    '> She said no. 7 people left...',
  ];

  test('AC-6 random answers of real blocks', () => {
    const random = randomFrom(83);
    for (let run = 0; run < 300; run += 1) {
      const blocks = Array.from(
        { length: 1 + Math.floor(random() * 8) },
        () => BLOCKS[Math.floor(random() * BLOCKS.length)],
      );
      expectAllLetters(blocks.join(random() < 0.5 ? '\n\n' : '\n'));
    }
  });

  const BITS = [
    ...['noon', 'Lee', 'Dr', 'No', 'always', 'été', '🎉', '12', '3.5'],
    ...['. ', '.', '? ', '! ', ', ', ' ', ' ', '\n', '\n\n', '\r\n'],
    ...['- ', '* ', '# ', '| ', '|', '"', '```', '(', ')', '[', ']'],
    ...['https://example.com/', '\t', ':', '=', '---'],
  ];

  test('AC-6 random answers of odd bits', () => {
    const random = randomFrom(6);
    for (let run = 0; run < 1000; run += 1) {
      expectAllLetters(
        Array.from(
          { length: 1 + Math.floor(random() * 40) },
          () => BITS[Math.floor(random() * BITS.length)],
        ).join(''),
      );
    }
  });
});

describe('AC-8: an answer at the limit is read fast', () => {
  const LIMIT = 20000;
  test.each([
    ['sentences', 'Dr. Lee opened 3 doors in 1987. '],
    ['one long word', 'x'],
    ['capitals', 'Lee '],
    ['digits', '1'],
    ['periods', '.'],
    ['quote marks', '"'],
    ['open brackets', '['],
    ['list marks', '- a\n'],
    ['table marks', '|'],
    ['code marks', '`'],
    ['links', 'https://'],
    ['spaces', 'a  '],
    ['empty lines', '\n'],
  ])('AC-8 20,000 characters of %s', (name, bit) => {
    const answer = bit.repeat(LIMIT).slice(0, LIMIT);
    // The fastest of three, so that a busy computer doesn't fail it.
    const times = [1, 2, 3].map(() => {
      const start = performance.now();
      claimsIn(answer);
      return performance.now() - start;
    });
    expect(Math.min(...times)).toBeLessThan(100);
  });
});
