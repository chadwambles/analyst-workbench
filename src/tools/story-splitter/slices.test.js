import { describe, expect, test } from 'vitest';
import { asStory, isLayer, storiesOf, toList, WAYS, waysOf } from './slices.js';
import { CAKE, CARD, ONLINE, storyOf } from './testStory.js';

const MAKING =
  'add, build, code, configure, connect, create, define, design, develop, implement, install, integrate, make, migrate, model, prepare, program, set up, test, update, write'.split(
    ', ',
  );
const PARTS =
  'API, architecture, back end, back-end, backend, code base, data model, database, databases, endpoint, endpoints, framework, front end, front-end, frontend, infrastructure, middleware, schema, screens, server, servers, UI, user interface, UX, wireframes'.split(
    ', ',
  );

describe('R9: what a layer is', () => {
  test.each(MAKING)('"%s" makes a part of a system', (word) => {
    expect(isLayer(`${word} the database`)).toBe(true);
    // Without a part of a system it can be anything.
    expect(isLayer(`${word} my list for Friday`)).toBe(false);
    expect(isLayer(word)).toBe(false);
  });

  test.each(PARTS)('"%s" is a part of a system', (word) => {
    expect(isLayer(`build a new ${word} for orders`)).toBe(true);
    expect(isLayer(`${word} for orders`)).toBe(true);
    expect(isLayer(`the ${word}`)).toBe(true);
    expect(isLayer(word)).toBe(true);
    // Only looking at one makes nothing.
    expect(isLayer(`see the ${word}`)).toBe(false);
  });

  test.each([
    // AC-14
    'build the database',
    'The API',
    'an API for orders',
    'the new database',
    'upgrade the server',
    'redesign the UI',
    // As people write them
    'set up the server',
    'create the API endpoints',
    'design the user interface',
    'add a back end for orders',
    'connect the middleware to the shop',
    'write the schema for orders',
    'migrate the old database',
    'make wireframes for every step',
    'develop the data model',
    'install the framework',
    'integrate the payment API',
    'prepare the infrastructure',
    'define the architecture',
    'code the screens',
    'backend for orders',
    'UI of the order form',
    'refactor',
    'refactor the checkout',
    'deploy the new version',
    'write tests',
    'write tests for the checkout',
    'write unit tests for the price',
    // With a "to" in front
    'to build the database',
    'To deploy the new version',
    'to the API',
    'to write unit tests',
    // Any letter case, spaces around it, and a mark after it
    'BUILD THE DATABASE',
    'Set Up The Server',
    'build the api',
    'WRITE TESTS',
    '  build the database  ',
    'build the database.',
    'build the database, then fill it',
    // Far on in the text
    `build ${'a very '.repeat(20)}big database`,
  ])('is a layer: "%s"', (text) => {
    expect(isLayer(text)).toBe(true);
  });

  test.each([
    // AC-15
    'add a deal to my sales pipeline',
    'add a component to my order',
    'create a report on the environment',
    'prepare the integration of a new colleague',
    'make a table reservation',
    'add a page to my album',
    'see the status of the server',
    // Words for making, for things that people want
    'order one cake and pay in the shop',
    'pay by card',
    'add a colleague to my trip',
    'create an invoice for one customer',
    'update my address',
    'test my hearing at home',
    'design my own birthday card',
    'program the heating for the weekend',
    'connect my bank account',
    'make an appointment with a doctor',
    'prepare a quote for one product',
    'write a review',
    'write a test for my class',
    'code my expenses to a cost center',
    'build a shopping list',
    'define who approves my leave',
    'migrate my contacts from my old phone',
    'model my pension for three ages',
    'configure my alerts',
    'set up a direct debit',
    'install a smoke alarm with a video',
    'to update my address',
    // Words for a part of a system, for things that people do with it
    'find components that are in stock',
    'report a problem with the user interface',
    'ask for an API key',
    'compare the servers I rent',
    'choose a framework agreement',
    'approve a request on my phone',
    // The words that the spec leaves out of the lists
    'create a table',
    'add a class to my timetable',
    'build a page about my shop',
    'define a service that I offer',
    // Other words that only start or end the same
    'additional server for a big party',
    'address the server by name',
    'makeup for the interface of a clown',
    'set the server a question',
    'refactored checkout',
    'deployment plan for Friday',
    'add my rapid order',
    'make a quick order',
    'design a suit',
    'add honey from my api\u00e1rio',
    // The words further on that only count at the start
    'see what changed after a deploy',
    'learn to write tests',
    // Nothing to go on
    '',
    '   ',
    'to',
    'the',
    'to the',
    '=1+1',
    '\u{1F680}',
    'x'.repeat(200),
  ])('is not a layer: "%s"', (text) => {
    expect(isLayer(text)).toBe(false);
  });
});

const QUESTIONS = [
  [
    'path',
    'Path',
    'What is the simplest way through, when nothing goes wrong?',
  ],
  ['rule', 'Rule', 'Which rule can wait, or be done by hand at first?'],
  [
    'data',
    'Data',
    'Which kind of thing comes first, and which kinds can wait?',
  ],
  ['role', 'Role', 'For whom is it worth the most?'],
  [
    'step',
    'Step',
    'Which step helps already, when the others stay as they are?',
  ],
];

describe('R8: five ways to cut', () => {
  test('have the names and questions of the spec, in its order', () => {
    expect(WAYS).toEqual(
      QUESTIONS.map(([id, name, question]) => ({ id, name, question })),
    );
  });

  const numbers = (slices) =>
    Object.fromEntries(
      waysOf(storyOf(slices)).map((way) => [way.id, way.numbers]),
    );

  test('AC-20: all five are there for a new story, without numbers', () => {
    expect(waysOf(storyOf())).toEqual(
      QUESTIONS.map(([id, name, question]) => ({
        id,
        name,
        question,
        numbers: [],
      })),
    );
  });

  test('AC-21: each has the places of its slices', () => {
    expect(
      numbers([
        ['One', 'role'],
        ['Two', 'path'],
        ['Three', ''],
        ['Four', 'role'],
      ]),
    ).toEqual({ path: [2], rule: [], data: [], role: [1, 4], step: [] });
  });

  test('30 slices can all be cut the same way', () => {
    const slices = Array.from({ length: 30 }, (_, i) => [`Slice ${i}`, 'data']);
    const { data } = numbers(slices);
    expect(data).toHaveLength(30);
    expect([data[0], data[9], data[29]]).toEqual([1, 10, 30]);
  });
});

describe('R10: as stories', () => {
  const sentence = (who, text, gives) => {
    const story = storyOf([[text, 'path', gives]], { who });
    return asStory(story, story.slices[0]);
  };

  test.each([
    [
      'AC-22: the story of the spec',
      ['customer', 'pay by card', "I don't need cash"],
      "As a customer, I want to pay by card, so that I don't need cash.",
    ],
    [
      'AC-23: no word or period is there twice',
      ['an employee', 'to see my hours.', 'so that I can plan'],
      'As an employee, I want to see my hours, so that I can plan.',
    ],
    [
      'a period after what it gives is there once',
      ['customer', 'pay by card', "I don't need cash."],
      "As a customer, I want to pay by card, so that I don't need cash.",
    ],
    [
      'all of them at once, in capitals too',
      ['the night nurse', 'To see my hours.', 'So that I can plan.'],
      'As the night nurse, I want to see my hours, so that I can plan.',
    ],
    [
      'spaces around the parts are gone',
      ['  customer ', '  pay by card ', " I don't need cash  "],
      "As a customer, I want to pay by card, so that I don't need cash.",
    ],
    [
      'a word that only starts with "to" stays whole',
      ['customer', 'total my hours', 'today is clear'],
      'As a customer, I want to total my hours, so that today is clear.',
    ],
    [
      'a "to" further on stays',
      ['customer', 'talk to a person', 'I know what to do'],
      'As a customer, I want to talk to a person, so that I know what to do.',
    ],
    [
      'odd text stays as it is',
      ['caf\u00e9 owner', '=1+1', '\u{1F680} | "fast"'],
      'As a caf\u00e9 owner, I want to =1+1, so that \u{1F680} | "fast".',
    ],
    [
      'the longest text stays whole',
      ['w'.repeat(80), 'x'.repeat(200), 'y'.repeat(200)],
      `As a ${'w'.repeat(80)}, I want to ${'x'.repeat(200)}, so that ${'y'.repeat(200)}.`,
    ],
  ])('%s', (_, [who, text, gives], words) => {
    expect(sentence(who, text, gives)).toBe(words);
  });

  test.each([
    ['auditor', 'As an auditor'],
    ['employee', 'As an employee'],
    ['intern', 'As an intern'],
    ['owner', 'As an owner'],
    ['underwriter', 'As an underwriter'],
    ['Employee', 'As an Employee'],
    ['manager', 'As a manager'],
    ['user', 'As a user'],
    ['union member', 'As a union member'],
    ['uninsured driver', 'As an uninsured driver'],
    ['hour manager', 'As an hour manager'],
    ['European driver', 'As a European driver'],
    ['A customer', 'As a customer'],
    ['a customer', 'As a customer'],
    ['an owner', 'As an owner'],
    ['the owner', 'As the owner'],
    // These only start with the letters of "a", "an" and "the".
    ['analyst', 'As an analyst'],
    ['animal doctor', 'As an animal doctor'],
    ['theater fan', 'As a theater fan'],
  ])('"%s" starts with "%s"', (who, start) => {
    expect(sentence(who, 'pay', 'I can go')).toBe(
      `${start}, I want to pay, so that I can go.`,
    );
  });

  test.each(['', '   '])('what it gives is "..." when it is "%s"', (gives) => {
    expect(sentence('customer', 'pay by card.', gives)).toBe(
      'As a customer, I want to pay by card, so that ...',
    );
  });

  test('"Who" is "..." when it is missing', () => {
    // The spec doesn't say whether the "a" stays, so both are fine.
    expect(sentence('  ', 'pay by card', 'I can go')).toMatch(
      /^As (a )?\.\.\., I want to pay by card, so that I can go\.$/,
    );
  });

  test('a slice without text is left out, and the others keep their number', () => {
    const story = storyOf([CAKE, ['  ', 'rule', 'Nothing'], CARD]);
    expect(storiesOf(story)).toEqual([
      {
        number: 1,
        text: 'As a customer, I want to order one cake and pay in the shop, so that I can order at night.',
      },
      {
        number: 3,
        text: "As a customer, I want to pay by card, so that I don't need cash.",
      },
    ]);
    expect(toList(story).trimEnd().split('\n')).toEqual([
      '1. As a customer, I want to order one cake and pay in the shop, so that I can order at night.',
      "3. As a customer, I want to pay by card, so that I don't need cash.",
    ]);
  });

  test.each([
    ['no slices', []],
    ['only slices without text', [['', 'path', 'x'], ['  ']]],
  ])('there are none with %s', (_, slices) => {
    expect(storiesOf(storyOf(slices))).toEqual([]);
  });

  test('AC-24: the copy is a numbered list', () => {
    expect(toList(ONLINE).trimEnd()).toBe(
      '1. As a customer, I want to order one cake and pay in the shop, so that I can order at night.\n' +
        "2. As a customer, I want to pay by card, so that I don't need cash.",
    );
  });
});

test('nothing changes the story it is given', () => {
  const story = storyOf([CAKE, ['to pay.', '', 'so that it is done.']]);
  const before = structuredClone(story);
  waysOf(story);
  asStory(story, story.slices[1]);
  storiesOf(story);
  toList(story);
  expect(story).toEqual(before);
});

describe('R9: what is done with a part of a system is no layer', () => {
  test.each([
    'add a customer to the database',
    'update my details in the database',
    'connect my phone to the server',
    'make a backup of my database',
    'create a framework agreement with a supplier',
    'write tests for my class',
    'deploy a nurse to another ward',
  ])('"%s" is a slice', (text) => {
    expect(isLayer(text)).toBe(false);
  });

  test.each([
    'setup the database',
    'Set up a new server',
    'I want to build the database',
    'deploy the app',
    'deploy a server',
    'write tests',
    'write unit tests for the total',
    'refactor',
  ])('"%s" is a layer', (text) => {
    expect(isLayer(text)).toBe(true);
  });
});

describe('R10: what people type', () => {
  const story = (slice, parts) => {
    const one = storyOf([slice], parts);
    return asStory(one, one.slices[0]);
  };

  test.each([
    ['Pay by card', 'pay by card'],
    ['PDF files by mail', 'PDF files by mail'],
    ['I want to pay by card', 'pay by card'],
  ])('"%s" reads as "%s"', (typed, words) => {
    expect(story([typed, 'step', "I don't need cash"])).toBe(
      `As a customer, I want to ${words}, so that I don't need cash.`,
    );
  });

  test.each(['it is safe!', 'I know: is it open?'])(
    '"%s" gets no period',
    (gives) => {
      expect(story(['pay', 'step', gives])).toBe(
        `As a customer, I want to pay, so that ${gives}`,
      );
    },
  );

  test.each([
    ['As a customer', 'As a customer'],
    ['as an owner', 'As an owner'],
    ['utility customer', 'As a utility customer'],
    ['unique visitor', 'As a unique visitor'],
    ['one-time buyer', 'As a one-time buyer'],
    ['usual buyer', 'As a usual buyer'],
    ['usher', 'As an usher'],
    ['usability tester', 'As a usability tester'],
    ['US customer', 'As a US customer'],
    ['UX designer', 'As a UX designer'],
    ['UK buyer', 'As a UK buyer'],
    ['Ukrainian buyer', 'As a Ukrainian buyer'],
    ['Uruguayan', 'As a Uruguayan'],
    ['unanimous board', 'As a unanimous board'],
    ['unidentified caller', 'As an unidentified caller'],
    ['uninsured driver', 'As an uninsured driver'],
    ['unimpressed buyer', 'As an unimpressed buyer'],
    ['university student', 'As a university student'],
    ['as  a customer', 'As a customer'],
    ['a\u00a0customer', 'As a customer'],
  ])('who: "%s"', (who, words) => {
    expect(story(['pay', 'step', 'x'], { who })).toBe(
      `${words}, I want to pay, so that x.`,
    );
  });

  test.each(['so  that I win', 'so\u00a0that I win', 'So that I win.'])(
    '"%s" does not say "so that" twice',
    (gives) => {
      expect(story(['pay', 'step', gives])).toBe(
        'As a customer, I want to pay, so that I win.',
      );
    },
  );

  test.each([
    ['to', 'so that'],
    ['To.', 'so that.'],
    ['I want to', 'So that '],
    ['i want to to', 'so that...'],
  ])('"%s" and "%s" say nothing yet', (text, gives) => {
    expect(story([text, 'step', gives])).toBe(
      'As a customer, I want to ..., so that ...',
    );
  });

  test('the same words further on stay', () => {
    expect(
      story(
        ['show what I want to buy', 'step', 'I plan so that I win. Or lose'],
        { who: 'buyer as a customer' },
      ),
    ).toBe(
      'As a buyer as a customer, I want to show what I want to buy, so that I plan so that I win. Or lose.',
    );
  });

  test('a word that starts with "to" stays', () => {
    expect(story(['total my orders', 'step', 'so thatched'])).toBe(
      'As a customer, I want to total my orders, so that so thatched.',
    );
  });

  test.each(['they say "ok."', 'I win…', 'they ask (why?)', 'I hear “yes!”'])(
    '%s has its own end',
    (gives) => {
      expect(story(['pay', 'step', gives])).toBe(
        `As a customer, I want to pay, so that ${gives}`,
      );
    },
  );

  test('a slice for somebody else names them', () => {
    expect(
      story(['see all orders', 'role', 'I know what to bake', ' baker ']),
    ).toBe(
      'As a baker, I want to see all orders, so that I know what to bake.',
    );
    expect(story(['pay', 'step', 'x', '  '])).toContain('As a customer');
  });

  test('a layer is left out, and the others keep their numbers', () => {
    const story = storyOf([CAKE, ['build the database', 'step', 'x'], CARD]);
    expect(storiesOf(story).map(({ number }) => number)).toEqual([1, 3]);
    expect(toList(story)).not.toContain('database');
  });

  test('AC-55: a layer with a reason to stay is a story', () => {
    const story = storyOf([
      CAKE,
      ['build the database', 'step', 'it is there', '', 'We need it now'],
      ['the API', 'step', 'it is there', '', ' '],
    ]);
    expect(storiesOf(story).map(({ number }) => number)).toEqual([1, 2]);
    expect(toList(story)).toContain(
      '2. As a customer, I want to build the database, so that it is there.\n',
    );
  });
});
