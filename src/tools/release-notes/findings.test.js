import { describe, expect, test } from 'vitest';
import { linesOf, piecesOf } from './findings.js';

const linesWith = (text, parts) =>
  linesOf({
    id: 'c1',
    text,
    kind: 'new',
    who: 'Customers',
    action: 'no',
    todo: '',
    by: '',
    keep: '',
    ...parts,
  });
const inside = (words) =>
  `Only your team knows "${words}". What does a customer notice?`;
const ticket = (words) =>
  `Ticket number: "${words}". It means nothing to a customer.`;
const action = (words) =>
  `Sounds like action: "${words}". If people have to do something, say what and by when.`;

test.each([
  '',
  '   ',
  'You can pick your own time',
  'Le caf\u00e9 \u{1F680}',
  '=1+1',
  'x'.repeat(300),
])('%j has no finding', (text) => {
  expect(linesWith(text)).toEqual([]);
});

describe('R8: words only your team knows', () => {
  test.each(
    'refactor,refactored,refactoring,hotfix,bugfix,bug fix,bug fixes,codebase,tech debt,technical debt,legacy code,rewrite,cleanup,clean-up,merge,merged,commit,committed,repo,deploy,deployed,deployment,rollback,unit test,unit tests,test coverage,under the hood,API,endpoint,endpoints,backend,back end,back-end,frontend,front end,front-end,database,DB,schema,query,queries,cache,caching,server,servers,payload,config,middleware,microservice,microservices,module,component,SDK,dependency,dependencies,JSON,null,regex,pipeline,sprint,epic,backlog,story points,user story,MVP,PoC,stakeholder,stakeholders,various,misc,miscellaneous,several fixes,minor fixes,minor changes,minor improvements,general improvements,performance improvements,stability improvements,optimized,optimization,edge case,edge cases,issue with,fixed an issue,improvements'.split(
      ',',
    ),
  )('"%s" is found, in any letter case', (words) => {
    expect(linesWith(`Now ${words} there`)).toEqual([inside(words)]);
    expect(linesWith(`Now ${words.toUpperCase()} there`)).toHaveLength(1);
    expect(linesWith(`Now ${words.toLowerCase()} there`)).toHaveLength(1);
  });

  test.each([
    ['SHOP-214: a new cart', 'SHOP-214'],
    ['A new cart (AB-1)', 'AB-1'],
    ['AC-14: a new cart, #214', '#214'],
    ['A new cart, see PR 12', 'PR 12'],
  ])('the ticket number in %j is found', (text, words) => {
    expect(linesWith(text)).toContain(ticket(words));
  });

  test.each([
    ['AC-14', 'Files in UTF-8 open'],
    ['AC-14', 'You can print on A4'],
    ['R8', 'New rules for COVID-19'],
    ['R8', 'We follow ISO-9001'],
    ['R8', 'Now with B-12 in it'],
    ['R8', 'You are our # 1'],
    ['R8', 'You can pay with a #hashtag'],
    ['R8', 'PR people can log in'],
    ['AC-15', 'The recommitting of the shop'],
    ['R8', 'A better commitment'],
    ['R8', 'Help in an emergency'],
    ['R8', 'A capital letter at the start'],
    ['R8', 'You can pay a parking ticket at any library branch'],
  ])('%s: nothing is found in %j', (_, text) => {
    expect(linesWith(text)).toEqual([]);
  });

  test.each([
    ['Minor improvements to the cart', ['minor improvements']],
    ['We fixed an issue with the cart', ['fixed an issue']],
    ['More unit tests for the cart', ['unit tests']],
    ['Two bug fixes for the cart', ['bug fixes']],
  ])('when words overlap, the longest counts: %s', (text, all) => {
    expect(linesWith(text).map((line) => line.toLowerCase())).toEqual(
      all.map((words) => inside(words).toLowerCase()),
    );
  });

  test('a word inside a ticket number is not counted again', () => {
    expect(linesWith('API-214: faster search')).toEqual([ticket('API-214')]);
  });

  test('the same word twice is one finding, and two numbers are two', () => {
    expect(linesWith('The server talks to the other server')).toEqual([
      inside('server'),
    ]);
    expect(linesWith('SHOP-1, SHOP-2 and SHOP-1')).toEqual([
      ticket('SHOP-1'),
      ticket('SHOP-2'),
    ]);
  });
});

describe('R9: changes that sound like action', () => {
  test.each(
    "you need to,you must,you have to,you should,you will need to,you'll need to,you’ll need to,please,make sure,required to,will stop working,stops working,no longer works,will no longer work,no longer supported,will be removed,was removed,has been removed,sign in again,log in again,update your,reset your,before you can".split(
      ',',
    ),
  )('"%s" is found while people do not need to act', (words) => {
    expect(linesWith(`The old card ${words} soon`)).toEqual([action(words)]);
    expect(linesWith(`The old card ${words.toUpperCase()} soon`)).toHaveLength(
      1,
    );
    expect(linesWith(`The old card ${words} soon`, { action: 'yes' })).toEqual(
      [],
    );
  });

  test.each([
    'You needed to wait before',
    'Books no longer show as late',
    'You can sign in with your card',
    'The new menu pleases people',
  ])('nothing is found in %j', (text) => {
    expect(linesWith(text)).toEqual([]);
  });
});

test('AC-13, AC-24: first the words of the team, and then the action', () => {
  expect(linesWith('SHOP-214: refactored the cart')).toEqual([
    ticket('SHOP-214'),
    inside('refactored'),
  ]);
  const text = 'Now you need to ask the server, please. See SHOP-214';
  const lines = [
    inside('server'),
    ticket('SHOP-214'),
    action('you need to'),
    action('please'),
  ];
  expect(linesWith(text)).toEqual(lines);
  expect(linesWith(text, { keep: 'Our readers know' })).toEqual(lines);
  expect(linesWith(text, { action: 'yes' })).toEqual(lines.slice(0, 2));
});

test('R12: a change that is not in the notes has no findings', () => {
  expect(
    linesWith('SHOP-214: you need to refactor', { kind: 'inside' }),
  ).toEqual([]);
});

describe('R12: the words that are marked', () => {
  const marked = (text, parts) =>
    piecesOf({ text, kind: 'new', action: '', ...parts })
      .map((piece) => (piece.isFound ? `[${piece.text}]` : piece.text))
      .join('|');

  test.each([
    ['A new way to pay', 'A new way to pay'],
    ['The API is faster', 'The |[API]| is faster'],
    ['API and cache', '[API]| and |[cache]'],
    // In the order of the text, and not in the order they were found in.
    [
      'Please sign in again for the new server',
      '[Please]| |[sign in again]| for the new |[server]',
    ],
    ['Fixed PROJ-12 in the API', 'Fixed |[PROJ-12]| in the |[API]'],
    // A word in a ticket number is marked once.
    ['Done: API-12', 'Done: |[API-12]'],
    ['', ''],
  ])('in %j', (text, pieces) => {
    expect(marked(text)).toBe(pieces);
  });

  test('nothing is marked in a change that is not in the notes', () => {
    expect(marked('The API is faster', { kind: 'inside' })).toBe(
      'The API is faster',
    );
  });
});
