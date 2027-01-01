import { describe, expect, test } from 'vitest';
import {
  choose,
  chooseOpen,
  clear,
  copyText,
  found,
  hasChangedSince,
  hide,
  isReady,
  join,
  joinable,
  newSession,
  part,
  putBack,
  putHere,
  summary,
  valuesOf,
  withText,
  withWords,
} from './session.js';

const start = (text, words = []) => withText(newSession(), text, words);
const own = (kind, ...words) => words.map((word) => ({ word, kind }));
const valueOf = (session, text) =>
  valuesOf(session).find((value) => value.text === text);
const keyOf = (session, text) => valueOf(session, text).key;
const choiceOf = (session, text) => valueOf(session, text).choice;
const wordOf = (session, text) => valueOf(session, text).word;
const hideWord = (session, text, word, kind) => {
  const from = text.indexOf(word);
  return hide(session, { from, to: from + word.length }, kind);
};
// Everything that is open is replaced, and the text is copied.
const copyAll = (session) => copyText(chooseOpen(session, 'replace'));
const copied = (text, words) => copyAll(start(text, words));

const SIXTEEN = 'a1B2c3D4e5F6g7H8';
const STRIPE = `sk_${'live_'}${SIXTEEN}`;
const DASHES = '-'.repeat(5);
const PRIVATE = `PRIVATE ${'KEY'}${DASHES}`;
const PEM = `${DASHES}BEGIN ${PRIVATE}\nMIIBVgIBADANBgkq\n${DASHES}END ${PRIVATE}`;

// Always the same numbers, so that a failure can be seen again.
function randomFrom(seed) {
  let state = seed;
  const next = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  const upTo = (count) => Math.floor(next() * count);
  return { upTo, pick: (list) => list[upTo(list.length)] };
}

describe('R10: choosing', () => {
  const text = 'Dear Annika, write to maria@example.com about Harbor.';
  const session = start(text, own('project', 'harbor'));

  test('a form and a word of my own start as replace, a suggestion without a choice', () => {
    expect(
      valuesOf(session).map((value) => [value.text, value.choice]),
    ).toEqual([
      ['Annika', ''],
      ['maria@example.com', 'replace'],
      ['Harbor', 'replace'],
    ]);
  });

  test('AC-13: nothing is copied while a suggestion has no choice', () => {
    expect(isReady(session)).toBe(false);
    expect(copyText(session)).toBeNull();
    for (const choice of ['replace', 'leave']) {
      const ready = choose(session, keyOf(session, 'Annika'), choice);
      expect(isReady(ready)).toBe(true);
      expect(copyText(ready)).not.toBeNull();
    }
  });

  test('AC-12: some replaced and some left', () => {
    let next = choose(session, keyOf(session, 'Annika'), 'replace');
    next = choose(next, keyOf(next, 'maria@example.com'), 'leave');
    expect(copyText(next).text).toBe(
      'Dear [Person 1], write to maria@example.com about [Project 1].',
    );
  });

  test('the open ones are answered together, and the others stay', () => {
    const left = choose(session, keyOf(session, 'Harbor'), 'leave');
    const all = chooseOpen(left, 'replace');
    expect(valuesOf(all).map(({ choice }) => choice)).toEqual([
      'replace',
      'replace',
      'leave',
    ]);
    expect(
      valuesOf(chooseOpen(session, 'leave')).map(({ choice }) => choice),
    ).toEqual(['leave', 'replace', 'replace']);
  });

  test('a choice can be changed', () => {
    const key = keyOf(session, 'Annika');
    const back = choose(choose(session, key, 'leave'), key, 'replace');
    expect(choiceOf(back, 'Annika')).toBe('replace');
  });

  test('every function leaves the session it was given as it was', () => {
    const before = JSON.stringify(valuesOf(session));
    const key = keyOf(session, 'Annika');
    choose(session, key, 'leave');
    chooseOpen(session, 'leave');
    hideWord(session, text, 'write', 'other');
    join(session, key, keyOf(session, 'Harbor'));
    withText(session, 'Something else', []);
    withWords(session, []);
    copyAll(session);
    expect(JSON.stringify(valuesOf(session))).toBe(before);
    expect(isReady(session)).toBe(false);
  });

  test('choices stay with other words of my own', () => {
    const left = choose(session, keyOf(session, 'maria@example.com'), 'leave');
    const next = withWords(left, own('place', 'write'));
    expect(choiceOf(next, 'maria@example.com')).toBe('leave');
    expect(choiceOf(next, 'write')).toBe('replace');
    expect(valueOf(next, 'Harbor')).toBeUndefined();
  });

  test('R8: what is inside a long one is looked at when that is left', () => {
    const link = 'https://example.com/u/info@example.com?token=abc123';
    const whole = start(`Open ${link} now`);
    expect(valuesOf(whole).map((value) => value.text)).toEqual([link]);
    const left = choose(whole, keyOf(whole, link), 'leave');
    expect(valueOf(left, 'info@example.com')).toBeDefined();
  });
});

describe('R10: hiding a part that I marked', () => {
  const text = 'Alfa met Brisk. Alfabet and Alfa stay.';

  test('it is found everywhere, as a whole word', () => {
    const session = hideWord(start(text), text, 'Alfa', 'project');
    expect(valueOf(session, 'Alfa')).toMatchObject({
      choice: 'replace',
      places: [
        { from: 0, to: 4 },
        { from: 28, to: 32 },
      ],
    });
    expect(copyAll(session).text).toBe(
      '[Project 1] met Brisk. Alfabet and [Project 1] stay.',
    );
  });
});

describe('R11: the made-up words', () => {
  test.each([
    ['[Person 1]', 'Dear Annika,', 'Annika'],
    ['[Email 1]', 'Ask maria@example.com now', 'maria@example.com'],
    ['[Phone 1]', 'Ring +44 20 7946 0958 now', '7946'],
    ['[Card 1]', 'Paid with 4111 1111 1111 1111 now', '1111'],
    ['[Account 1]', 'Pay NL91 ABNA 0417 1643 00 now', 'ABNA'],
    ['[Account 1]', 'account number 12345678', '12345678'],
    ['[Account 1]', 'routing number 021000021', '021000021'],
    ['[Account 1]', 'sort code 20-00-00', '20-00-00'],
    ['[ID 1]', 'It is 123-45-6789 now', '6789'],
    ['[ID 1]', 'It is 912-70-1234 now', '1234'],
    ['[ID 1]', 'it is customer 48213 again', '48213'],
    ['[ID 1]', 'it is case 20931 again', '20931'],
    ['[Address 1]', 'they moved to 12 Main Street', 'Main'],
    ['[IP address 1]', 'The server at 10.20.30.40 is down', '10.20'],
    ['[Company 1]', 'we work with Blue Harbor Ltd today', 'Blue Harbor'],
    ['[Date 1]', 'born 14 March 1985', '1985'],
    ['[Link 1]', 'Open https://example.com/?token=abc now', 'abc'],
    ['[Key 1]', `Use ${STRIPE} now`, SIXTEEN],
    ['[Key 1]', PEM, 'MIIB'],
    ['[Password 1]', 'password: hunter2', 'hunter2'],
  ])('%s in %j', (word, text, hidden) => {
    const result = copied(text).text;
    expect(result).toContain(word);
    expect(result).not.toContain(hidden);
  });

  test.each([
    ['person', '[Person 1]'],
    ['company', '[Company 1]'],
    ['project', '[Project 1]'],
    ['place', '[Place 1]'],
    ['other', '[Other 1]'],
  ])('a word of my own of the kind %s', (kind, word) => {
    expect(copied('the harbor plan', own(kind, 'harbor')).text).toBe(
      `the ${word} plan`,
    );
  });

  test('each label is numbered by itself, in the order of the text', () => {
    const { text } = copied(
      'b@example.com, a@example.com, 10.20.30.40, b@example.com',
    );
    expect(text).toBe('[Email 1], [Email 2], [IP address 1], [Email 1]');
  });

  test('an IBAN and an account number share their numbers', () => {
    const { text } = copied('NL91 ABNA 0417 1643 00, or account 12345678');
    expect(text).toBe('[Account 1], or account [Account 2]');
  });

  test('two ways of writing one card are one word', () => {
    const { text } = copied('4111 1111 1111 1111 and 4111111111111111');
    expect(text).toBe('[Card 1] and [Card 1]');
  });

  test('capital letters make another password', () => {
    const { text } = copied('password: hunter2 and password: Hunter2');
    expect(text).toBe('password: [Password 1] and password: [Password 2]');
  });

  test.each([
    ['AC-15: starts at 2', '[Person 1] met Alfa', '[Person 1] met [Person 2]'],
    [
      'starts after the highest one',
      '[Person 7] and [Person 3] met Alfa',
      '[Person 7] and [Person 3] met [Person 8]',
    ],
    [
      'goes by the label',
      '[Email 4] is not from Alfa',
      '[Email 4] is not from [Person 1]',
    ],
  ])('a text with such a word in it: %s', (_, text, result) => {
    expect(copied(text, own('person', 'alfa')).text).toBe(result);
  });

  test('a value that is hidden later gets the next number', () => {
    const text = 'Alfa met Brisk.';
    const first = copied(text, own('project', 'brisk'));
    expect(first.text).toBe('Alfa met [Project 1].');
    const second = copyAll(hideWord(first.session, text, 'Alfa', 'project'));
    expect(second.text).toBe('[Project 2] met [Project 1].');
  });

  test('a word is not given again after its value is left', () => {
    const text = 'Alfa met Brisk.';
    const first = copied(text, own('project', 'alfa'));
    const left = choose(first.session, keyOf(first.session, 'Alfa'), 'leave');
    const second = copyAll(hideWord(left, text, 'Brisk', 'project'));
    expect(second.text).toBe('Alfa met [Project 2].');
    const third = copyAll(
      choose(second.session, keyOf(second.session, 'Alfa'), 'replace'),
    );
    expect(third.text).toBe('[Project 1] met [Project 2].');
  });

  test('a new text keeps the words that were given', () => {
    const words = own('project', 'alfa', 'brisk', 'corden');
    const first = copied('Alfa met Brisk.', words);
    const second = copyAll(
      withText(first.session, 'Corden, Brisk and [Project 1]', words),
    );
    expect(second.text).toBe('[Project 3], [Project 2] and [Project 1]');
    // The last one is the word that this page gave to Alfa.
    expect(putBack(second.session, second.text).text).toBe(
      'Corden, Brisk and Alfa',
    );
  });

  test('a word that was in the first text is never put back', () => {
    const { session, text } = copied(
      '[Person 1] met Alfa',
      own('person', 'alfa'),
    );
    expect(putBack(session, text).text).toBe('[Person 1] met Alfa');
  });
});

describe('R11: a change after copying', () => {
  const words = own('project', 'alfa', 'brisk');

  test('a changed choice is told until the text is copied again', () => {
    const session = start('Alfa met Brisk.', words);
    expect(hasChangedSince(session)).toBe(false);
    const first = copyAll(session);
    expect(hasChangedSince(first.session)).toBe(false);
    const changed = choose(
      first.session,
      keyOf(first.session, 'Alfa'),
      'leave',
    );
    expect(hasChangedSince(changed)).toBe(true);
    expect(hasChangedSince(copyText(changed).session)).toBe(false);
  });

  test('AC-18: hiding an earlier word leaves the old copy as it was', () => {
    const text = 'Alfa met Brisk.';
    const first = copied(text, own('project', 'brisk'));
    const next = copyAll(hideWord(first.session, text, 'Alfa', 'project'));
    expect(putBack(next.session, first.text).text).toBe(text);
    expect(putBack(next.session, next.text).text).toBe(text);
  });

  test('AC-18: leaving one leaves the old copy as it was', () => {
    const first = copied('Alfa met Brisk.', words);
    const left = choose(first.session, keyOf(first.session, 'Alfa'), 'leave');
    expect(putBack(left, first.text).text).toBe('Alfa met Brisk.');
    const { session, text } = copyText(left);
    expect(text).toBe('Alfa met [Project 2].');
    expect(putBack(session, first.text).text).toBe('Alfa met Brisk.');
  });

  test('AC-18: after joining, both old words still work', () => {
    const people = own('person', 'Annika', 'Annika Berg');
    const first = copied('Annika Berg wrote. Annika left.', people);
    expect(first.text).toBe('[Person 1] wrote. [Person 2] left.');
    const { session } = first;
    const joined = join(
      session,
      keyOf(session, 'Annika'),
      keyOf(session, 'Annika Berg'),
    );
    const back = putBack(joined, first.text).text;
    // What the shorter one gives back can be read two ways.
    expect(back).toMatch(/^Annika Berg wrote\. Annika( Berg)? left\.$/);
  });

  // No joins here. Each copy that was ever made has to give its own text again.
  test('AC-18: no word ever changes or goes to another value', () => {
    const NAMES = ['Alfa', 'Brisk', 'Corden', 'Dulmet', 'Ezkul', 'Fundel'];
    for (let seed = 1; seed <= 40; seed += 1) {
      const { upTo, pick } = randomFrom(seed);
      const mine = own('project', ...NAMES.slice(0, 3));
      const makeText = () =>
        Array.from({ length: 1 + upTo(6) }, () => pick(NAMES)).join(' and ');
      let text = makeText();
      let session = start(text, mine);
      const copies = [];
      const given = new Map();
      for (let step = 0; step < 15; step += 1) {
        const act = upTo(4);
        const values = valuesOf(session);
        if (act === 0) {
          text = makeText();
          session = withText(session, text, mine);
        } else if (act === 1) {
          session = hideWord(session, text, text.split(' and ')[0], 'project');
        } else if (act === 2 && values.length > 0) {
          session = choose(
            session,
            pick(values).key,
            pick(['replace', 'leave']),
          );
        }
        const copy = copyAll(session);
        session = copy.session;
        copies.push({ text, copy: copy.text });
        for (const { word, text: value } of valuesOf(session)) {
          if (!word) continue;
          expect(given.get(word) ?? value).toBe(value);
          given.set(word, value);
        }
        // One value never has two words.
        expect(new Set(given.values()).size).toBe(given.size);
        for (const old of copies) {
          expect(putBack(session, old.copy).text).toBe(old.text);
        }
      }
    }
  });
});

describe('AC-14: one person with several names', () => {
  const text = 'Annika spoke. Annika Berg agreed. Berg signed.';
  const session = start(text, own('person', 'Annika', 'Annika Berg', 'Berg'));
  const joined = join(
    join(session, keyOf(session, 'Annika'), keyOf(session, 'Annika Berg')),
    keyOf(session, 'Berg'),
    keyOf(session, 'Annika Berg'),
  );

  test('they are three words when nobody says so', () => {
    expect(copyAll(session).text).toBe(
      '[Person 1] spoke. [Person 2] agreed. [Person 3] signed.',
    );
    expect(valuesOf(session).map(({ sameAs }) => sameAs)).toEqual(['', '', '']);
  });

  test('they are one word when I join them', () => {
    expect(copyAll(joined).text).toBe(
      '[Person 1] spoke. [Person 1] agreed. [Person 1] signed.',
    );
    expect(valueOf(joined, 'Annika').sameAs).toBe(keyOf(joined, 'Annika Berg'));
    expect(valueOf(joined, 'Berg').sameAs).toBe(keyOf(joined, 'Annika Berg'));
  });

  test('R13: the longest one comes back, and a line says so', () => {
    const { session: after, text: copy } = copyAll(joined);
    const back = putBack(after, copy);
    expect(back.text).toBe(
      'Annika Berg spoke. Annika Berg agreed. Annika Berg signed.',
    );
    expect(back.notes.join(' ')).toContain('Annika Berg');
  });

  test('one can be parted again', () => {
    const apart = part(joined, keyOf(joined, 'Berg'));
    expect(valueOf(apart, 'Berg').sameAs).toBe('');
    expect(valueOf(apart, 'Annika').sameAs).toBe(keyOf(apart, 'Annika Berg'));
    expect(copyAll(apart).text).toBe(
      '[Person 1] spoke. [Person 1] agreed. [Person 2] signed.',
    );
  });

  test('it is offered when one is part of the other', () => {
    const names = start(
      'Dear Annika Berg,\nDear Annika,\nDear Berg,\nDear Tomasz,',
    );
    const textOf = (key) =>
      valuesOf(names).find((value) => value.key === key).text;
    const pairs = joinable(names).map((pair) => pair.map(textOf).sort());
    expect(pairs.sort()).toEqual([
      ['Annika Berg', 'Berg'],
      ['Annika', 'Annika Berg'],
    ]);
  });
});

describe('R12: what the result says', () => {
  const text = [
    'info@example.com',
    'desk@example.org',
    '4111 1111 1111 1111',
    'Dear Annika,',
    'Dear Tomasz,',
    'Dear Helena,',
    '+44 20 7946 0958',
  ].join('\n');

  test('the counts of what is replaced and left', () => {
    const session = chooseOpen(start(text), 'replace');
    const left = choose(session, keyOf(session, '+44 20 7946 0958'), 'leave');
    const line =
      'Replaced: 2 email addresses, 1 card number and 3 names. Left: 1 phone number.';
    expect(summary(left)).toBe(line);
    expect(found(copyText(left).session)).toContain(
      'Replaced: 2 email addresses, 1 card number and 3 names.',
    );
  });

  test('AC-27: a word with its kind and how often it is there', () => {
    const { session } = copied('Dear Annika,\nHi Annika,\nDear Annika,');
    expect(found(session)).toContain('[Person 1]: a name, 3 times.');
  });

  const everything = [
    ['zorblat@example.com', 'zorblat@example.com'],
    ['Ring +44 20 7946 0958 now', '7946'],
    ['Paid with 4111 1111 1111 1111 now', '4111'],
    ['Paid with 4012 8888 8888 1882 now', '8888'],
    ['Pay NL91 ABNA 0417 1643 00 now', 'ABNA'],
    ['account number 87654321', '87654321'],
    ['It is 123-45-6789 now', '6789'],
    ['it is case 20931 again', '20931'],
    ['they moved to 12 Oldbrook Street', 'Oldbrook'],
    ['The server at 10.20.30.40 is down', '10.20'],
    ['we work with Kwistel Ltd today', 'Kwistel'],
    ['born 14 March 1985', '1985'],
    ['Open https://example.net/?token=qwx now', 'qwx'],
    ['password: hunter2', 'hunter2'],
    [`Use ${STRIPE} now`, SIXTEEN],
    ['Dear Annika,', 'Annika'],
    ['the harbor plan', 'harbor'],
  ];
  const all = start(
    everything.map(([line]) => line).join('\n'),
    own('project', 'harbor'),
  );
  test.each([
    ['replaced', chooseOpen(all, 'replace')],
    [
      'left',
      valuesOf(all).reduce(
        (session, { key }) => choose(session, key, 'leave'),
        all,
      ),
    ],
  ])('AC-27: no real value, when all are %s', (_, session) => {
    // What is inside a long one that was left can be open.
    let ready = session;
    for (let round = 0; round < 5; round += 1)
      ready = chooseOpen(ready, 'leave');
    const after = copyText(ready).session;
    for (const said of [found(after), summary(after)]) {
      for (const [, value] of everything) expect(said).not.toContain(value);
      expect(said).not.toMatch(/\b(safe|clean|anonymous|ready to share)\b/i);
    }
  });
});

describe('R13: put them back', () => {
  const people = own('person', 'Alfa', 'Brisk');
  const { session, text } = copied('Alfa met Brisk.', people);

  test('exact words, wherever they stand, with their places', () => {
    const answer = "**[Person 2]** saw [Person 1]'s plan, and [Person 2] left.";
    const back = putBack(session, answer);
    expect(back.text).toBe("**Brisk** saw Alfa's plan, and Brisk left.");
    expect(back.places).toMatchObject([
      { from: 2, to: 7, word: '[Person 2]' },
      { from: 14, to: 18, word: '[Person 1]' },
      { from: 31, to: 36, word: '[Person 2]' },
    ]);
    expect(back.unsure).toEqual([]);
    expect(back.absent).toEqual([]);
    expect(back.notes).toEqual([]);
  });

  test.each(['Person 1', '[Person 1', '(Person 1)', '[Person_1]'])(
    'AC-19: %j is listed with the word it fits',
    (words) => {
      const answer = `I think ${words} is right.`;
      const back = putBack(session, answer);
      expect(back.text).toBe(answer);
      expect(back.unsure).toHaveLength(1);
      const [one] = back.unsure;
      expect(one.word).toBe('[Person 1]');
      expect(answer.slice(one.from, one.to)).toBe(one.words);
      expect(words).toContain(one.words);
    },
  );

  test.each(['[person one]', '[Persons 1 and 2]', '[Person 9]'])(
    'AC-19: %j is listed',
    (words) => {
      const answer = `I think ${words} is right.`;
      const back = putBack(session, answer);
      expect(back.text).toBe(answer);
      expect(back.unsure).toHaveLength(1);
      expect(answer.slice(back.unsure[0].from, back.unsure[0].to)).toBe(
        back.unsure[0].words,
      );
      expect(words).toContain(back.unsure[0].words);
    },
  );

  test.each(['[Person 9]', '[Persons 1 and 2]'])(
    'AC-19: %j fits no single word',
    (words) => {
      expect(putBack(session, `See ${words}.`).unsure[0].word).toBe('');
    },
  );

  test('AC-19: each has its place in the answer, in order', () => {
    const answer = 'Person 1 met [Person 2], [person one] and [Person 9].';
    const { text: result, unsure } = putBack(session, answer);
    expect(result).toBe('Person 1 met Brisk, [person one] and [Person 9].');
    expect(unsure).toHaveLength(3);
    expect(unsure[0]).toMatchObject({ from: 0, to: 8, words: 'Person 1' });
    expect(unsure[1].from).toBeGreaterThan(20);
    expect(unsure[2].from).toBeGreaterThan(unsure[1].from);
  });

  test('a word can be put right by hand, at that place only', () => {
    const answer = 'Person 1 met Person 1.';
    const fixed = putHere(session, answer, { from: 13, to: 21 }, '[Person 1]');
    expect(fixed).toBe('Person 1 met [Person 1].');
    expect(putBack(session, fixed).text).toBe('Person 1 met Alfa.');
  });

  test('words that do not come back are named', () => {
    expect(putBack(session, 'Only [Person 2] is here.').absent).toEqual([
      '[Person 1]',
    ]);
    expect(putBack(session, 'Nobody is here.').absent).toEqual([
      '[Person 1]',
      '[Person 2]',
    ]);
    expect(putBack(session, text).absent).toEqual([]);
  });

  test('a real value with such a word in it is not replaced again', () => {
    const words = [
      ...own('person', 'Alfa'),
      ...own('project', 'Team [Person 1]'),
    ];
    const first = copied('Alfa is here.', words);
    const second = copyAll(
      withText(first.session, 'Team [Person 1] and Alfa', words),
    );
    expect(second.text).toBe('[Project 1] and [Person 1]');
    expect(putBack(second.session, second.text).text).toBe(
      'Team [Person 1] and Alfa',
    );
  });

  test.each(['A$&B', "A$'B", 'A$1B', 'A\\nB', 'constructor', '<b>x</b>'])(
    'the value %j comes back as it was',
    (value) => {
      const first = copied(`the ${value} plan`, own('project', value));
      expect(first.text).toBe('the [Project 1] plan');
      expect(putBack(first.session, first.text).text).toBe(`the ${value} plan`);
    },
  );

  test('a value that was written in two ways comes back as the first', () => {
    const first = copied('4111 1111 1111 1111 and 4111111111111111');
    const back = putBack(first.session, first.text);
    expect(back.text).toBe('4111 1111 1111 1111 and 4111 1111 1111 1111');
    expect(back.notes).toEqual([
      '[Card 1] was written in 2 ways. The first one is used.',
    ]);
  });

  test.each([
    ['a key', `Use ${STRIPE} now`, 'Use [Key 1] now'],
    ['a private key', `Use\n${PEM}\nnow`, 'Use\n[Key 1]\nnow'],
    ['a password', 'password: hunter2', 'password: [Password 1]'],
  ])('%s is not put back', (_, first, copy) => {
    const result = copied(first);
    expect(result.text).toBe(copy);
    const back = putBack(result.session, copy);
    expect(back.text).toBe(copy);
    expect(back.notes).toEqual(["Keys and passwords aren't put back."]);
  });

  test('AC-26: nothing is left after clearing', () => {
    expect(clear()).toEqual(newSession());
    expect(valuesOf(clear())).toEqual([]);
    expect(putBack(clear(), text).text).toBe(text);
  });
});

describe('AC-12, AC-17: random texts', () => {
  // None of these is a form, so they have to come out as they went in.
  const BETWEEN = [
    'and then',
    'x =a+b x',
    'so $& or $1x or \\w too',
    'the\r\nnext\tline',
    'two  spaces  here',
    'café \u{1F680} e\u0301 \u200B here',
    'a <b>bold</b> word',
    'see [this] or {that}',
    'end.\n\n\nnew',
    "it's -- quoted",
  ];
  const VALUES = [
    ['Email', 'maria@example.com'],
    ['Email', 'kim.otter@example.org'],
    ['IP address', '10.20.30.40'],
    ['Card', '4111 1111 1111 1111'],
    ['Card', '5555-5555-5555-4444'],
    ['Account', 'NL91 ABNA 0417 1643 00'],
    ['ID', '123-45-6789'],
    ['Link', 'https://example.com/a?token=abc'],
    ['Phone', '+44 20 7946 0958'],
    ['Project', 'blue harbor'],
  ];
  const words = own('project', 'blue harbor');

  test('only the values change, and they all come back', () => {
    for (let seed = 1; seed <= 150; seed += 1) {
      const { upTo, pick } = randomFrom(seed);
      const given = new Map();
      const counts = {};
      let text = 'so';
      let expected = 'so';
      for (let step = 0; step < 1 + upTo(10); step += 1) {
        const [label, value] = pick(VALUES);
        if (!given.has(value)) {
          counts[label] = (counts[label] ?? 0) + 1;
          given.set(value, `[${label} ${counts[label]}]`);
        }
        const between = pick(BETWEEN);
        text += ` ${value} ${between}`;
        expected += ` ${given.get(value)} ${between}`;
      }
      const copy = copyText(start(text, words));
      expect(copy.text).toBe(expected);
      const back = putBack(copy.session, copy.text);
      expect(back.text).toBe(text);
      expect(back.absent).toEqual([]);
    }
  });

  // Forms, halves of forms and odd signs, in any order and without spaces.
  const PIECES = [
    ...VALUES.map(([, value]) => value),
    ...BETWEEN,
    'Dear Annika,',
    'Berg',
    'Annika Berg',
    '4111 1111 1111 1112',
    'customer 48213',
    '12 Main Street',
    '[Person 1]',
    '[Email 3]',
    'Person 1',
    'user@',
    '192.168.',
    'https://',
    '?token=',
    '@',
    '"',
    '\n',
    ' ',
    ' ',
    ', ',
    '7',
  ];

  test('whatever is in it, the copy gives the same text again', () => {
    let checked = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const { upTo, pick } = randomFrom(seed);
      const text = Array.from({ length: 1 + upTo(14) }, () =>
        pick(PIECES),
      ).join('');
      let session = start(text, words);
      for (let round = 0; round < 50 && !isReady(session); round += 1) {
        const { key } = valuesOf(session).find(({ choice }) => choice === '');
        session = choose(session, key, pick(['replace', 'leave']));
      }
      const copy = copyText(session);
      expect(copy).not.toBeNull();
      const replaced = valuesOf(session).filter(
        ({ choice }) => choice === 'replace',
      );
      // R13 says what these come back as.
      const isOther = replaced.some(
        (value) =>
          ['key', 'privatekey', 'password'].includes(value.kind) ||
          value.places.some(
            ({ from, to }) => text.slice(from, to) !== value.text,
          ),
      );
      if (isOther) continue;
      checked += 1;
      expect(putBack(copy.session, copy.text).text).toBe(text);
    }
    expect(checked).toBeGreaterThan(100);
  });

  test.each(['', ' \n ', 'Hello', '=SUM(A)', '-x', '+x', '@x', '\u{1F680}'])(
    'a text without anything private stays as it is: %j',
    (text) => {
      const copy = copyText(start(text));
      // Whether an empty text can be copied is not in the spec.
      if (text.trim() === '') expect(copy?.text ?? text).toBe(text);
      else expect(copy.text).toBe(text);
    },
  );
});

describe('AC-11: 50,000 characters within a second', () => {
  const LIMIT = 50000;
  test.each(['a', '1', '@', '[', ' ', 'a@a.nl,', '[Person 1]', 'Person1'])(
    '%j, over and over, from text to answer',
    (part_) => {
      const text = part_.repeat(LIMIT).slice(0, LIMIT);
      const begin = performance.now();
      const copy = copyAll(start(text, own('project', 'harbor')));
      putBack(copy.session, text);
      expect(performance.now() - begin).toBeLessThan(1000);
    },
  );
});

test('wordOf: a word is there once the text was copied', () => {
  const { session } = copied(
    'Alfa met Brisk.',
    own('project', 'alfa', 'brisk'),
  );
  expect([wordOf(session, 'Alfa'), wordOf(session, 'Brisk')]).toEqual([
    '[Project 1]',
    '[Project 2]',
  ]);
});
