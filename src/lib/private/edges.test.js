// Where a form begins and ends, and what is just outside it: R8 in specs/safe-to-paste.md.
// Everything here is invented, or kept for examples. Keys are put together from pieces, so
// that no scanner takes this file for a leak.
import { describe, expect, test } from 'vitest';
import { clean } from './clean.js';
import { withoutEnd } from './ends.js';
import { FIRST_NAMES } from './firstNames.js';
import { findForms, withoutOverlap } from './forms.js';

// [[the text at that place, whether it is sure]] of these kinds.
const found = (text, ...kinds) =>
  findForms(text, kinds).map(({ from, to, isSure }) => [
    text.slice(from, to),
    isSure,
  ]);
// Each row: a text, and what is found in it.
const finds = (kinds, rows) =>
  test.each(rows)('%j', (text, ...words) => {
    expect(found(text, ...kinds)).toEqual(words);
  });
const sure = (words) => [words, true];
const maybe = (words) => [words, false];

const SIXTEEN = 'a1B2c3D4e5F6g7H8';
const KEY = `ghp_${SIXTEEN}`;

describe('small helpers', () => {
  test('signs are taken from the end only', () => {
    expect(withoutEnd('.a.b.,.', '.,')).toBe('.a.b');
    expect(withoutEnd('...', '.')).toBe('');
    expect(withoutEnd('', '.')).toBe('');
  });

  test('every digit of another script is an ordinary one, from 0 to 9', () => {
    expect(clean('\u0660\u0669\u06f0\u06f9\u0966\u096f').text).toBe('090909');
  });

  test('first names are single words in small letters', () => {
    expect(FIRST_NAMES.has('maria')).toBe(true);
    expect(FIRST_NAMES.has('zoe')).toBe(true);
    expect(FIRST_NAMES.size).toBeGreaterThan(200);
    expect([...FIRST_NAMES].filter((name) => !/^[a-z]+$/.test(name))).toEqual(
      [],
    );
  });
});

describe('matches that touch', () => {
  const one = (kind, from, to) => ({ kind, from, to, isSure: true });
  test('both stay, and come in the order of the text', () => {
    const all = [one('phone', 3, 8), one('email', 0, 3), one('ip', 8, 10)];
    expect(withoutOverlap(all)).toEqual([all[1], all[0], all[2]]);
  });
  test('one that shares a single sign with a longer one goes', () => {
    const all = [one('email', 0, 4), one('phone', 3, 8), one('ip', 7, 9)];
    expect(withoutOverlap(all)).toEqual([all[1]]);
  });
  test('a kind that was not asked for is left out', () => {
    expect(findForms('Tax ID 12-3456789', ['ssn'])).toEqual([]);
  });
});

describe('an email address', () => {
  finds(
    ['email'],
    [
      ["Write to 'maria@example.com' now", sure('maria@example.com')],
      ['...maria@example.com', sure('maria@example.com')],
      [
        'maria@example.com,jan@example.org',
        sure('maria@example.com'),
        sure('jan@example.org'),
      ],
      ['maria@example.com: she knows', sure('maria@example.com')],
      // Only the address of code has a colon right behind it.
      ['git@example.com', sure('git@example.com')],
      ['legit@example.com:22', sure('legit@example.com')],
      ['gita@example.com:22', sure('gita@example.com')],
      ['@example.com'],
      ["'@example.com"],
      ['maria@'],
      ['maria@localhost'],
      ['@maria'],
    ],
  );
});

describe('a card number', () => {
  const CARD = '4111 1111 1111 1111';
  finds(
    ['card'],
    [
      [`${CARD} 12`, sure(CARD)],
      [`99 ${CARD}`, sure(CARD)],
      [`22 ${CARD}`, sure(CARD)],
      ['41 11 11 11 11 11 11 11', sure('41 11 11 11 11 11 11 11')],
      [
        `${CARD} and 5555 5555 5555 4444`,
        sure(CARD),
        sure('5555 5555 5555 4444'),
      ],
      // Part of something longer
      [`x${CARD}`],
      [`${CARD}x`],
      // The right check digit, in no groups of a card
      ['41111111  11111111'],
      ['ZZ12 3456 7890 1234 5678'],
      ['Room A1 3456 7890 1234 5678', maybe('3456 7890 1234 5678')],
      ['Room 112 3456 7890 1234 5678', maybe('3456 7890 1234 5678')],
      ['41 11 11 11 11 11 11 12'],
    ],
  );

  test('only one with more between its groups says so', () => {
    expect(findForms(CARD, ['card'])).toEqual([
      { kind: 'card', from: 0, to: 19, isSure: true },
    ]);
    expect(findForms('4111 1111 1111 1112', ['card'])).toEqual([
      { kind: 'card', from: 0, to: 19, isSure: false },
    ]);
    expect(findForms('4111  1111  1111  1111', ['card'])).toEqual([
      { kind: 'card', from: 0, to: 22, isSure: false, isApart: true },
    ]);
  });
});

describe('an IBAN', () => {
  finds(
    ['iban'],
    [
      // 14 signs, and then 15
      ['NL91 ABNA 0417 16'],
      ['NL91 ABNA 0417 164', maybe('NL91 ABNA 0417 164')],
      ['NL91ABNA04171643', maybe('NL91ABNA04171643')],
      [`NL91${'0417'.repeat(7)}04`, maybe(`NL91${'0417'.repeat(7)}04`)],
      // Without three digits in a row after its start it is a word.
      ['NL91ABCDEFGHIJKLMNO'],
      ['NL911ABCDEFGHIJKLM'],
      ['ZZ91 ABNA 0417 1643 00'],
      ['ZZ 91 ABNA 0417 1643 00'],
      ['NL 91 ABNA 0417 1643 00X'],
      ['NL91 ABNA 0417 1643 00 is the one', sure('NL91 ABNA 0417 1643 00')],
      ['nl91 abna 0417 1643 01 paid today', maybe('nl91 abna 0417 1643 01')],
    ],
  );
});

describe('a phone number', () => {
  finds(
    ['phone'],
    [
      // 6 digits, and then 7
      ['+44 2079'],
      ['+44 20794', sure('+44 20794')],
      // As many whole groups as have at most 15 digits
      ['+44 20 7946 0958 1234567', sure('+44 20 7946 0958')],
      // An amount, and a number before a comma
      ['We paid 1250000500,50 for it'],
      ['We paid 1250000500.5 for it'],
      ['Ring 2250000500, please', maybe('2250000500')],
      // 9 digits without a space
      ['code 061234567'],
      ['code 06 1234567', maybe('06 1234567')],
      // 00 in place of the +
      ['from 004412345'],
      ['from 00441234567', maybe('00441234567')],
      ['from 00441234567890123', maybe('00441234567890123')],
      ['from 004412345678901234'],
      ['from 2100441234567'],
      ['from 000441234567'],
      // What is counted, and what is called
      ['call 1250000500 times'],
      ['tel: none, we call 1000000 times'],
      ['phone: 5550147 calls', sure('5550147')],
      ['phone=  5550147 calls', sure('5550147')],
      ["phone:'5550147 calls", sure('5550147')],
      // The time of a computer
      ['1735689600', maybe('1735689600')],
      ['maxAge: 1735689600'],
      ['expiresIn: 1735689600'],
      ['Max: 1735689600', maybe('1735689600')],
      ['climax_age: 1735689600', maybe('1735689600')],
      ['maxine_age: 1735689600', maybe('1735689600')],
    ],
  );
});

describe('an account number', () => {
  finds(
    ['account'],
    [
      ['sort code 20-00-00', sure('20-00-00')],
      ['account 20-00-00'],
      ['account 12345'],
      ['account 123456', sure('123456')],
      ['on account 100000 dollars:'],
      ['account: 100000 dollars', sure('100000')],
    ],
  );
});

describe('a Social Security number or an ITIN', () => {
  finds(
    ['ssn', 'itin'],
    [
      ['000-12-3456', maybe('000-12-3456')],
      ['000 12 3456'],
      ['SSN 000 12 3456', maybe('000 12 3456')],
      ['SSN 000123456', maybe('000123456')],
      ['SSN: 123456789', sure('123456789')],
      ['My tax ID 12-3456789, please', sure('12-3456789')],
    ],
  );

  test('only one in an odd form says so', () => {
    expect(findForms('123.45.6789', ['ssn'])).toEqual([
      { kind: 'ssn', from: 0, to: 11, isSure: false, isApart: true },
    ]);
    expect(findForms('123-45-6789', ['ssn'])).toEqual([
      { kind: 'ssn', from: 0, to: 11, isSure: true },
    ]);
  });
});

describe('an IP address with colons', () => {
  finds(
    ['ip'],
    [
      ['at ::1 now', sure('::1')],
      ['at 2001:db8::1 now', sure('2001:db8::1')],
      ['at 2001:db8:0:0:0:0:0:1 now', sure('2001:db8:0:0:0:0:0:1')],
      ['at 1:2:3:4:5:6:7:: now', sure('1:2:3:4:5:6:7::')],
      ['at ::ffff:203.0.113.24 now', sure('::ffff:203.0.113.24')],
      ['at 1:2:3:4:5:6:203.0.113.24 now', sure('1:2:3:4:5:6:203.0.113.24')],
      // 7 parts, 9 parts, and 8 with a shortened piece
      ['at 1:2:3:4:5:6:7 now'],
      ['at 1:2:3:4:5:6:7:8:9 now'],
      ['at 1:2:3:4:5:6:7:8:: now'],
      ['at 2001::db8::1 now'],
      ['at 20011::1 now'],
      ['at ::20011 now'],
      ['at ::ffff:999.0.113.24 now'],
      ['at 10:45:30 now'],
      ['a::b'.replace(/[ab]/g, '')],
    ],
  );
});

describe('a link', () => {
  const at = 'https://vexlo.example';
  const LONG = 'a1b2c3d4e5f6';
  const forty = 'a1b2c3d4e5'.repeat(4);
  finds(
    ['link'],
    [
      [`${at}/?token=x7`, sure(`${at}/?token=x7`)],
      [`${at}/?token=`],
      [`${at}/?token=&list=2`],
      [`${at}/?=${LONG}`],
      // Only after "?", "&" or "#"
      [`${at}/token=${LONG}`],
      // 12 signs or fewer
      [`${at}/?code=${LONG}`, sure(`${at}/?code=${LONG}`)],
      [`${at}/?code=x7y8`, maybe(`${at}/?code=x7y8`)],
      [`${at}/?monkey=${LONG}`, maybe(`${at}/?monkey=${LONG}`)],
      // The key of a page is ordinary, until it is long.
      [`${at}/?page_token=${forty.slice(1)}`],
      [`${at}/?page_token=${forty}`, sure(`${at}/?page_token=${forty}`)],
      [`${at}/?cache_key=${LONG}`, maybe(`${at}/?cache_key=${LONG}`)],
      [`${at}/?cache_key=x7y8`],
      // What stands around it
      [`7${at}/?token=x7`, sure(`${at}/?token=x7`)],
      ['://vexlo.example/?token=x7'],
      ['7://vexlo.example/?token=x7'],
      ['https:// token=x7'],
      [`(${at}/?token=x7)`, sure(`${at}/?token=x7`)],
      [`[${at}/?token=x7].`, sure(`${at}/?token=x7`)],
      [`{${at}/?token=x7}`, sure(`${at}/?token=x7`)],
      [`${at}/a(b)?token=x(7)`, sure(`${at}/a(b)?token=x(7)`)],
      [`${at}/?token=x[7]`, sure(`${at}/?token=x[7]`)],
      [`${at}/?token=x{7}`, sure(`${at}/?token=x{7}`)],
      [`((${at}/?token=x(7)))`, sure(`${at}/?token=x(7)`)],
      // One in another, and two in a text
      [`${at}/?to=${at}/&token=x7`, sure(`${at}/?to=${at}/&token=x7`)],
      [
        `${at}/?token=x7 or ${at}/?pwd=y8`,
        sure(`${at}/?token=x7`),
        sure(`${at}/?pwd=y8`),
      ],
    ],
  );
});

describe('a private key', () => {
  const line = (edge) => `-----${edge} PRIVATE ${'KEY'}-----`;
  const BODY = 'MIIBVgIBADANBgkq';
  const whole = `${line('BEGIN')}\n${BODY}\n${line('END')}`;
  finds(
    ['privatekey'],
    [
      [`${line('END')}\n${whole}\nthe rest`, sure(whole)],
      [`${whole}\n${whole}`, sure(whole), sure(whole)],
      [
        `${line('BEGIN')}\n${line('BEGIN')}\n${BODY}\n\nthe rest`,
        sure(`${line('BEGIN')}\n${line('BEGIN')}\n${BODY}`),
      ],
    ],
  );
});

describe('a key', () => {
  finds(
    ['key'],
    [
      // Words that start as a key does
      ['We use sk-learn for it'],
      ['We use hf_transfer for it'],
      [`hf_${SIXTEEN}`, sure(`hf_${SIXTEEN}`)],
      ['It starts with ghp_- or ghp_.'],
      [`It is ${KEY}.`, sure(KEY)],
      [`It is ${KEY}-.`, sure(KEY)],
      ['ghp_a1B2', maybe('ghp_a1B2')],
      // The next line, when it can be the rest of it
      [`My ${KEY}\r\nx7y8z9w0\r\nbye`, sure(KEY), maybe('x7y8z9w0')],
      [`My ${KEY}\nharborgate`, sure(KEY)],
      [`My ${KEY}\n20270101`, sure(KEY)],
      [`My ${KEY} x\nx7y8z9w0`, sure(KEY)],
      // After a word such as "token"
      ['token: ab1'],
      ['token: ab12', maybe('ab12')],
      ['token: ----'],
      ['secret: harborgate', maybe('harborgate')],
      ['secret: harborgate then'],
      ['secret: harborgate  then'],
      ['secret: harborgate, then', maybe('harborgate')],
      ['secret: harbor7 then', maybe('harbor7')],
      ['secret: 7harbor then', maybe('7harbor')],
      [`(token: ${SIXTEEN})`, sure(SIXTEEN)],
      [`api_key=${SIXTEEN}&user.name=ines`, sure(SIXTEEN)],
      [`SECRET_KEY=${SIXTEEN}&user-name=ines`, sure(SIXTEEN)],
      ['SECRET_KEY=ab12&user_name=harborgate'],
      // What looks like no key
      ['The key is 1234567890123456'],
      ['The key is customerorderstatusname'],
      ['The key is customer-order-status2027'],
      ['key: harbor-orders-2027.json'],
      ['key: harbor-orders-2027.htm'],
      ['key: ./harbor/orders/2027'],
      ['SECRET_KEY=a1b2.com7x9k2m4q8', sure('a1b2.com7x9k2m4q8')],
      [
        'SECRET_KEY=customer-order-status-2027x8',
        sure('customer-order-status-2027x8'),
      ],
      [
        'SECRET_KEY=7customer-order-status-2027',
        sure('7customer-order-status-2027'),
      ],
      // In the head of a request
      ['Bearer harborharborharbor'],
      [`Bearer ${SIXTEEN}`, sure(SIXTEEN)],
      ['Authorization: Basic aW5lczpoYXJib3I=', sure('aW5lczpoYXJib3I=')],
    ],
  );
});

describe('a password', () => {
  const VALUE = 'Plum-Kite-77';
  finds(
    ['password'],
    [
      // Where the value ends
      [`password: ${VALUE}</strong> and more`, sure(VALUE)],
      [`("password: ${VALUE}")`, sure(VALUE)],
      ['passphrase: Plum Kite 77  \nnext', sure('Plum Kite 77')],
      ['password: ""'],
      ['password: "required"'],
      ['password: Plum;Kite', sure('Plum;Kite')],
      [`user=ines;password=${VALUE};port=1`, sure(VALUE)],
      // Only signs
      ['password: #$%^', sure('#$%^')],
      ['password: #$%'],
      // A count of tests, or a short password
      ['PASS: 412'],
      ['PASS: 4123', sure('4123')],
      ['password: 412', sure('412')],
      // A name and a password in one
      [`Username/password: ines/${VALUE}`, sure(VALUE)],
      ['password: ines / harbor', sure('ines')],
      // A word of code, and a word
      ['password = harborgate', maybe('harborgate')],
      ['password=harborgate', sure('harborgate')],
      // More words behind it, or the rest of the sentence
      ['password: Kelp 2231 harvest.,', maybe('Kelp 2231 harvest')],
      ['password: Plum and kite', sure('Plum')],
      ['password: Plum we can all meet at 12', sure('Plum')],
      ['password: Plum Kite. At 12', sure('Plum')],
      ['password: Plum7 Kite 12', sure('Plum7')],
      [`password: Plum ${'harbor'.repeat(7)} 7`, sure('Plum')],
      // On the next line, and with an empty one between
      ['Password:\nharborgate', maybe('harborgate')],
      ['Password:\n\nharborgate'],
      // Beside the word it has to look like one.
      ['passcode 447'],
      ['passcode 4471', maybe('4471')],
      ['password "ab1!"'],
      ['password "a1b2c"', maybe('a1b2c')],
      ['password "harbor!!"'],
      ['password "har!bor"', maybe('har!bor')],
      [`my password ${VALUE}!?`, maybe(VALUE)],
      ['The password is harborgate...', maybe('harborgate')],
      ['The password is .'],
      // In a tag
      ['<password> required </password>'],
      [`<password>${VALUE}</password>`, sure(VALUE)],
    ],
  );
});

describe('a column of passwords', () => {
  finds(
    ['password'],
    [
      ['user,password\n"Park, Ines",Plum-77', maybe('Plum-77')],
      ['size,password,note\n5"x,Plum-77,6"x', maybe('Plum-77')],
      ['size,password\n"5 x,Plum-77', maybe('Plum-77')],
      ['user,password\nines,Plum-77\n  \njan,Kite-88', maybe('Plum-77')],
      [
        'user,password\nines,Plum-77\ntoo,many,cells\njan,Kite-88',
        maybe('Plum-77'),
        maybe('Kite-88'),
      ],
      ['| User | Password |\n| ines | **`Plum-77`** |', maybe('Plum-77')],
      // A word of five letters, and nothing that isn't one
      ['user,password\nines,harbor', maybe('harbor')],
      ['user,password\nines,harb'],
      ['user,password\nines,harbor gate'],
      ['user,password\nines,- harbor'],
      ['user,pass\nines,harbor'],
      // No column with that name
      ['passenger,seat\nInes,Plum-77'],
      ['my password list\nharbor'],
    ],
  );
});
