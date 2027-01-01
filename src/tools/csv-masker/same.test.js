// Some of the masker's rules are in src/lib/private/, where "Safe to paste" reads them too.
// The fingerprint below was made before they moved, on 1 January 2027. It changes as soon as
// the masker gives one other answer.
import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { kindOf, hasPhone, isCard, saidBy, saysNames } from './look.js';
import { nextStep } from './logic.js';
import sample from './sample.json';
import { maskText } from './testPlan.js';

// The same numbers every time.
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const HEADINGS =
  'name,customer,email,phone,mobile,From,To,card,iban,id,order_id,ssn,ip,address,street,city,dob,birth_date,notes,comment,amount,status,first name,last name,teller,Product name'.split(
    ',',
  );
const WORDS =
  'Maria,Lopez,Okonkwo,Jan,de,Vries,van der Berg,O\'Brien,Will,Grace,Main,Street,Elm,Ave,order,called,about,the,late,invoice,Mr.,Dr.,Ltd,"x",José,Müller,yes,no,open'.split(
    ',',
  );

function makeCell(random) {
  const one = (list) => list[Math.floor(random() * list.length)];
  const digits = (count) =>
    Array.from({ length: count }, () => Math.floor(random() * 10)).join('');
  const word = () => one(WORDS);
  const kinds = [
    () => '',
    () => word(),
    () => `${word()} ${word()}`,
    () => `${word()}, ${word()}`,
    () =>
      Array.from({ length: 3 + Math.floor(random() * 9) }, word).join(' ') +
      one(['', ` ${digits(4)}`, ` ${digits(3)}-555-${digits(4)}`]),
    () =>
      `${word()}.${word()}@${one(['example.com', 'mail.test', 'x'])}`.toLowerCase(),
    () => `${digits(3)}-${digits(3)}-${digits(4)}`,
    () => `+${digits(2)} ${digits(2)} ${digits(3)} ${digits(4)}`,
    () =>
      `(${digits(3)}) ${digits(3)}-${digits(4)}${one(['', ' x12', 'ext 4'])}`,
    () => digits(5 + Math.floor(random() * 11)),
    () => `${digits(3)}-${digits(2)}-${digits(4)}`,
    () =>
      one([
        '4111 1111 1111 1111',
        '4539863753520553',
        `4111-1111-1111-${digits(4)}`,
        '4539 8637 5352 0553 12/28',
      ]),
    () =>
      one([
        'GB82 WEST 1234 5698 7654 32',
        'NL91ABNA0417164300',
        `GB${digits(2)} WEST ${digits(4)}`,
      ]),
    () => `${digits(2)}.${digits(3)}.${digits(1)}.${digits(2)}`,
    () =>
      `${digits(2)} ${word()} ${one(['St', 'Street', 'Ave', 'road', 'Square'])}`,
    () =>
      one(['2027-05-03', '5/3/2027', '03.05.1984', '2027-05-03 10:15', '1984']),
    () => `${digits(3)}.${digits(2)}`,
    () => one(['anonymous', 'withheld', 'n/a', '-', 'true']),
  ];
  return one(kinds)();
}

// 100 files of 20 rows, so 2,000 random rows of 4 cells.
function answersOf(random) {
  const answers = [];
  for (let file = 0; file < 100; file += 1) {
    const headings = Array.from(
      { length: 4 },
      (_, at) =>
        `${HEADINGS[Math.floor(random() * HEADINGS.length)]}${at > 1 ? ` ${at}` : ''}`,
    );
    const kept = headings.map(() => makeCell(random));
    const rows = Array.from({ length: 20 }, () =>
      headings.map((_, at) => (random() < 0.3 ? kept[at] : makeCell(random))),
    );
    const cellsOf = (at) => rows.map((cells) => cells[at]);
    answers.push(
      headings.map((name, at) => [
        name,
        kindOf(name, cellsOf(at)),
        saidBy(name),
        saysNames(name),
        cellsOf(at).map((cell) => [hasPhone(cell), isCard(cell)]),
      ]),
    );
    const uses = ['mask', 'remove', 'keep', 'keep'];
    const text = [headings, ...rows]
      .map((cells) =>
        cells.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(','),
      )
      .join('\n');
    answers.push(
      maskText(
        text,
        [...new Set(headings)].map((name, at) => ({
          name,
          use: uses[at],
          found: kindOf(name, cellsOf(at)),
        })),
      ),
    );
  }
  return answers;
}

const asText = (value) =>
  JSON.stringify(value, (_, own) =>
    own instanceof Set || own instanceof Map ? [...own] : own,
  );

test('the masker gives the same answers as before its rules moved', () => {
  const answers = [
    ...answersOf(createRandom(82)),
    ...sample.plans.map((plan) => nextStep(plan)),
  ];
  expect(createHash('sha256').update(asText(answers)).digest('hex')).toBe(
    'ced988dda33c4b755361d4374ceb23ff29d0a840dcf1624fbc132cf4d1c1fa36',
  );
});
