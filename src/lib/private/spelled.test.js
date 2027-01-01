// What privacy-checker and ai-checker found in the finished tool: odd ways to write a
// form, and ordinary words that look like one. R8 in specs/safe-to-paste.md.
import { describe, expect, test } from 'vitest';
import { clean, withoutMarks } from './clean.js';
import { findForms } from './forms.js';

const found = (text, kinds) =>
  findForms(text, kinds).map(({ from, to, isSure }) => [
    text.slice(from, to),
    isSure,
  ]);
// The text with a star for each sign that was found.
const hidden = (text, kinds) => {
  let own = text;
  for (const { from, to } of findForms(text, kinds))
    own = own.slice(0, from) + '*'.repeat(to - from) + own.slice(to);
  return own;
};

// Invented, or kept for examples. Keys are put together here, so that a scanner for
// secrets doesn't take this file for a leak.
const CARD = '4111 1111 1111 1111';
const IBAN = 'NL91 ABNA 0417 1643 00';
const PHONE = '212-555-0147';
const KEY = `ghp_${'a1B2c3D4e5F6g7H8'}i9J0k1L2m3N4o5P6q7R8`;
const wide = (text) =>
  text.replace(/[!-~]/g, (sign) =>
    String.fromCharCode(sign.charCodeAt(0) + 0xfee0),
  );

describe('a clean text keeps the place of every sign', () => {
  test('without what nobody sees', () => {
    const text = '\u200bab\u00ad\u200bcd\ufeff';
    const own = clean(text);
    expect(own.text).toBe('abcd');
    expect([0, 1, 2, 3].map((at) => text[own.placeOf(at)]).join('')).toBe(
      'abcd',
    );
    // Hidden signs at the end of a match stay out of it.
    expect(text.slice(own.placeOf(0), own.endOf(2))).toBe('ab');
    expect(text.slice(own.placeOf(2), own.endOf(4))).toBe('cd');
  });

  test('a text without any is the same one', () => {
    expect(clean('a b').text).toBe('a b');
    expect(clean('a b').placeOf(2)).toBe(2);
  });

  test('digits, dashes and spaces of other scripts are ordinary ones', () => {
    expect(
      clean('\u0664\u06f1\u0967 \uff11\u00a0\u202f\u2011\u2212\uff20').text,
    ).toBe('411 1  --@');
  });

  test('a mark of two signs, and a coded at sign, keep their places', () => {
    const text = '**a**b&#64;c';
    const own = withoutMarks(clean(text));
    expect(own.text).toBe('ab@c');
    expect(text.slice(own.placeOf(0), own.endOf(2))).toBe('a**b');
    expect(own.placeOf(3)).toBe(text.length - 1);
  });
});

describe('the same number in other spaces, dashes and digits', () => {
  test.each([
    ['a space that never breaks', CARD.replaceAll(' ', '\u00a0')],
    ['a narrow space', CARD.replaceAll(' ', '\u202f')],
    ['a dash that never breaks', CARD.replaceAll(' ', '\u2011')],
    ['a long dash', CARD.replaceAll(' ', '\u2013')],
    ['a sign that nobody sees', CARD.replaceAll(' ', '\u200b')],
    ['one inside a group', '4111 11\u200b11 1111 1111'],
    ['wide digits', wide(CARD)],
    [
      'Arabic digits',
      CARD.replace(/\d/g, (one) => String.fromCharCode(0x660 + Number(one))),
    ],
  ])('a card with %s', (_, text) => {
    expect(found(text, ['card'])).toEqual([[text, true]]);
  });

  test.each([
    ['two spaces', '4111  1111  1111  1111'],
    ['tabs', '4111\t1111\t1111\t1111'],
    ['periods', '4111.1111.1111.1111'],
    ['slashes', '4111/1111/1111/1111'],
    ['a line break', '4111 1111\n1111 1111'],
    ['the cells of a table', '4111 | 1111 | 1111 | 1111'],
  ])('a card with %s is suggested', (_, text) => {
    expect(found(text, ['card'])).toEqual([[text, false]]);
    expect(findForms(text, ['card'])[0].isApart).toBe(true);
  });

  test('after the word card, with more space, it is replaced', () => {
    expect(found('Card 4111  1111  1111  1111', ['card'])).toEqual([
      ['4111  1111  1111  1111', true],
    ]);
  });

  test.each([
    ['a cell of a CSV', `1,Ines,4111111111111111,0929,417`, '4111111111111111'],
    ['a date and a code behind it', `${CARD},12/29,417`, CARD],
    ['the same with a space', `${CARD} 12/29 417`, CARD],
    ['marks for bold', `**${CARD}**`, CARD],
    ['marks around a part', `**4111** 1111 1111 1111`, '4111** 1111 1111 1111'],
    ['Japanese letters', `\u30ab4111111111111111\u3067`, '4111111111111111'],
  ])('a card with %s', (_, text, words) => {
    expect(found(text, ['card'])).toEqual([[words, true]]);
  });

  test.each([
    ['years and amounts that fit by chance', '2026\t1300\t2027\t1400\t2028'],
    ['a fraction', '0.4111111111111111'],
    ['four groups with a wrong digit', '4111.1111.1111.1112'],
  ])('no card: %s', (_, text) => {
    expect(found(text, ['card']).filter(([, isSure]) => isSure)).toEqual([]);
  });

  test.each([
    ['dashes', IBAN.replaceAll(' ', '-')],
    ['periods', IBAN.replaceAll(' ', '.')],
    ['two spaces', IBAN.replaceAll(' ', '  ')],
    ['tabs', IBAN.replaceAll(' ', '\t')],
    ['a line break', IBAN.replace('ABNA ', 'ABNA\n')],
    ['other groups', 'NL91 ABNA 0417164300'],
    ['a space after the country', 'NL 91 ABNA 0417 1643 00'],
    ['signs that nobody sees', IBAN.replaceAll(' ', '\u200b')],
    ['wide signs', wide(IBAN)],
  ])('an IBAN with %s', (_, text) => {
    expect(found(`Pay ${text} today`, ['iban'])).toEqual([[text, true]]);
  });

  test('an IBAN right behind the word IBAN', () => {
    expect(found('IBANNL91ABNA0417164300', ['iban'])).toEqual([
      ['NL91ABNA0417164300', true],
    ]);
  });

  test.each([
    ['a letter too many', 'NL91 ABNA 0417 1643 00X'],
    ['a wrong check number over two lines', 'NL92 ABNA\n0417 1643 00'],
  ])('no IBAN for certain: %s', (_, text) => {
    expect(found(text, ['iban']).filter(([, isSure]) => isSure)).toEqual([]);
  });

  test.each([
    PHONE.replaceAll('-', '\u2011'),
    PHONE.replaceAll('-', '\u2212'),
    '+1\u202f212\u202f555\u202f0147',
    wide('+12125550147'),
    '(212) 555 - 0147',
    '+ 44 20 7946 0958',
  ])('the phone number %s', (text) => {
    expect(found(text, ['phone'])).toEqual([[text, true]]);
  });

  test.each([
    '0044 20 7946 0958',
    '0031612345678',
    '212  555  0147',
    '212\t555\t0147',
    '212-\n555-0147',
  ])('%j is suggested as a phone number', (text) => {
    expect(found(text, ['phone'])).toEqual([[text, false]]);
  });

  test.each(['Ph: 5550147', 'Mob. 5550147', 'Call me on 5550147'])(
    'after a short word for phone: %s',
    (text) => {
      expect(found(text, ['phone'])).toEqual([['5550147', true]]);
    },
  );

  test.each([
    'We call 1000000 times a day',
    'Phone 1234567 units sold',
    'created_at: 1735689600',
    'timestamp=1735689600',
    'the largest int is 2147483647',
  ])('no phone number in %s', (text) => {
    expect(found(text, ['phone'])).toEqual([]);
  });

  test.each([
    ['123\u201145\u20116789', true],
    ['123\u201345\u20136789', true],
    ['123.45.6789', false],
    ['123 - 45 - 6789', false],
    ['123-45-\n6789', false],
  ])('the Social Security number %j', (text, isSure) => {
    expect(found(text, ['ssn', 'itin'])).toEqual([[text, isSure]]);
  });

  test('in a table, and with periods after the word', () => {
    expect(found('| SSN | 123456789 |', ['ssn'])).toEqual([
      ['123456789', true],
    ]);
    expect(found('SSN 123.45.6789', ['ssn'])).toEqual([['123.45.6789', true]]);
  });

  test('the tax number of a company is no Social Security number', () => {
    expect(
      findForms('Tax ID 12-3456789', ['ssn', 'itin']).map(({ kind }) => kind),
    ).toEqual(['itin']);
  });

  test.each([
    ['Account number (USD): 55012887', '55012887'],
    ['Account number - 55012887', '55012887'],
    ['acc no 55012887', '55012887'],
    ['Account number:\n55012887', '55012887'],
    ['| Account | 55012887 |', '55012887'],
  ])('%j', (text, words) => {
    expect(found(text, ['account'])).toEqual([[words, true]]);
  });

  test('an amount after account is none', () => {
    expect(found('on account 100000 dollars', ['account'])).toEqual([]);
  });
});

describe('an email address', () => {
  test.each([
    ['ines.park\u200b@example.com', 'ines.park\u200b@example.com'],
    ['ines\\.park@example\\.com', 'ines\\.park@example\\.com'],
    ['ines.park%40example.com', 'ines.park%40example.com'],
    ['ines.park&#64;example.com', 'ines.park&#64;example.com'],
    [wide('ines.park@example.com'), wide('ines.park@example.com')],
  ])('%s', (text, words) => {
    expect(found(text, ['email'])).toEqual([[words, true]]);
  });

  test('with marks around a part, nothing of it stays', () => {
    expect(hidden('**ines.park**@example.com', ['email'])).not.toMatch(/[a-z]/);
  });

  test.each([
    'sam @ vexlo.io',
    'sam at vexlo dot io',
    'sam [at] vexlo [dot] io',
    'sam(at)vexlo(dot)io',
  ])('%s is almost one', (text) => {
    expect(found(text, ['email'])).toEqual([[text, false]]);
  });

  test.each([
    'Look at README.md first',
    'It fails at main.js and sheet.test.js',
    'I work at booking.com',
    'git@github.com:acme/app.git',
  ])('none in %s', (text) => {
    expect(found(text, ['email'])).toEqual([]);
  });
});

describe('an IP address', () => {
  test.each([
    'Firefox 133.0.3.1',
    'see section 1.2.3.4',
    'firmware 2.14.0.7',
    '.NET 4.8.1.2',
  ])('none in %s', (text) => {
    expect(found(text, ['ip'])).toEqual([]);
  });
});

describe('a password', () => {
  const VALUE = 'Plum-Kite-77';
  test.each([
    `*Password:* ${VALUE}`,
    `_Password:_ ${VALUE}`,
    `**Password:** ${VALUE}`,
    `**Password: ** ${VALUE}`,
    `***Password:*** ${VALUE}`,
    `**Password**: ${VALUE}`,
    `Password: **${VALUE}**`,
    `password: \`${VALUE}\``,
    `<b>Password:</b> ${VALUE}`,
    `<password>${VALUE}</password>`,
    `| Password: | ${VALUE} |`,
    `['password' => '${VALUE}'];`,
    `password == ${VALUE}`,
    `password := ${VALUE}`,
    `new password -> ${VALUE}`,
    `password\uff1a${VALUE}`,
    `pass\u200bword: ${VALUE}`,
    `password: \u201cPlum Kite 77\u201d`,
    `{"password": "Plum Kite 77"}`,
    `Username / password: ines / ${VALUE}`,
    `passwords: ${VALUE}`,
    `pass phrase: Plum Kite 77`,
    `Pin code: 4471`,
    `DB_PASS=${VALUE};`,
    `Server=sql7;Password=${VALUE};Encrypt=true`,
    `(pw: ${VALUE})`,
  ])('nothing of it stays in %j', (text) => {
    expect(hidden(text, ['password'])).not.toMatch(/Plum|Kite|77|4471/);
    expect(findForms(text, ['password'])[0].isSure).toBe(true);
  });

  test.each([
    `password for the portal: ${VALUE}`,
    `Password (temporary): ${VALUE}`,
    `| Password | ${VALUE} |`,
    `password,${VALUE}`,
    `--password ${VALUE}`,
    `mysql -u ines -p${VALUE}`,
    `The password was ${VALUE}`,
    `Your password for the VPN is ${VALUE}`,
    `Password - ${VALUE}`,
    `my password ${VALUE}`,
    `password "${VALUE}"`,
    `passcode 447119`,
    `login: ines / ${VALUE}`,
    `**Password**\n${VALUE}`,
    `Password:\n${VALUE}`,
    `Password:\n\n${VALUE}`,
    `user,password\nines,${VALUE}`,
    `| User | Password |\n| --- | --- |\n| ines | ${VALUE} |`,
  ])('it is suggested in %j', (text) => {
    expect(hidden(text, ['password'])).not.toMatch(/Plum|Kite|77|4471/);
    expect(findForms(text, ['password'])[0].isSure).toBe(false);
  });

  test.each(['password: Kelp 2231 harvest', 'password: Plum Kite 77'])(
    'more words behind it are suggested with it: %s',
    (text) => {
      expect(found(text, ['password'])).toEqual([
        [text.slice('password: '.length), false],
      ]);
    },
  );

  test.each([
    'PASS: 41 tests, FAIL: 2',
    'password: string',
    'password: required',
    'password: <your password>',
    'password: ${{ secrets.DB }}',
    'password = process.env.DB_PASS',
    'password: ******',
    'PIN: optional',
    'token: none, password: null',
    'The password is at least 12 signs',
    'The password is wrong',
    'passwords = load()',
    '**Password:**',
    'Password:\n\nRegards,\nInes',
    '| Password | Name |\n| --- | --- |\n| yes | Ines |',
    'pass,fail\nalpha,beta',
  ])('none in %j', (text) => {
    expect(found(text, ['password'])).toEqual([]);
  });

  test('a comparison in code is only suggested', () => {
    expect(found('if (password === confirm) save', ['password'])).toEqual([
      ['confirm', false],
    ]);
  });
});

describe('a key', () => {
  const VALUE = 'Zk39dkQpw82hhTq1';
  test.each([
    'aws_secret_access_key = ',
    '"SecretAccessKey": "',
    'secret_key=',
    'key: ',
    'Access key: ',
    'DJANGO_SECRET_KEY=',
    'SECRET_KEY_BASE=',
    'secretKey: ',
    'ENCRYPTION_KEY=',
    'subscription-key: ',
    'The token is ',
    'my api key is ',
    'the secret is ',
    'API key ',
    'API key:\n',
    'Authorization: token ',
    "token => '",
    'session_id=',
    '| token | ',
    '**Token:** ',
  ])('after %j', (before) => {
    expect(found(`${before}${VALUE}`, ['key'])).toEqual([[VALUE, true]]);
  });

  test('with slashes and plus signs in it', () => {
    const value = 'R3RWS5Dnr/F92q4q+yxcbPhI8KcQkdIi4UcQoXw7';
    expect(found(`secret_key=${value}`, ['key'])).toEqual([[value, true]]);
  });

  test.each([
    ['a sign that nobody sees', `${KEY.slice(0, 12)}\u200b${KEY.slice(12)}`],
    ['a mark before the line', KEY.replace('_', '\\_')],
  ])('with %s', (_, text) => {
    expect(found(text, ['key'])).toEqual([[text, true]]);
  });

  test('the rest of it on the next line is suggested', () => {
    const text = `${KEY.slice(0, 20)}\n${KEY.slice(20)}`;
    expect(found(text, ['key'])).toEqual([
      [KEY.slice(0, 20), true],
      [KEY.slice(20), false],
    ]);
  });

  test.each(['hvs.', 'hvb.', `sb_${'secret_'}`])(
    'that starts with %s',
    (own) => {
      const text = `${own}${VALUE}`;
      expect(found(text, ['key'])).toEqual([[text, true]]);
    },
  );

  test.each([
    'token: none',
    'secret: optional',
    'token: str',
    'Secret: nobody likes the new logo',
    'The key: keep it short',
    'The key is customer-order-status-2027',
    'key: https://example.com/a1b2c3d4e5f6',
    'npm_config_registry',
  ])('none in %s', (text) => {
    expect(found(text, ['key'])).toEqual([]);
  });
});

describe('a link', () => {
  test.each([
    'https://acme.webhook.office.com/webhookb2/a1b2c3d4/IncomingWebhook/e5',
    'https://vexlo.io/u?session=DIrIYuB4LiNXsFV202',
  ])('%s has a secret in it', (text) => {
    expect(found(text, ['link'])).toEqual([[text, true]]);
  });

  test('a link to start again with a password is suggested', () => {
    const text = 'https://vexlo.io/reset/X1XsuoQkDB1bSBegeK0SX6B9';
    expect(found(text, ['link'])).toEqual([[text, false]]);
  });

  test.each([
    'https://vexlo.io/list?next_page_token=3',
    'https://vexlo.io/list?auth=none',
    'https://vexlo.io/list?sort_key=name&category_key=shoes',
    'https://vexlo.io/list?monkey=1&keyword=token',
  ])('%s is an ordinary one', (text) => {
    expect(found(text)).toEqual([]);
  });
});

// Longer than a visitor waits would be a page that stands still.
test.each([
  'password: ',
  'password\n',
  '| password ',
  'key ',
  'a_',
  'DE89 ',
  '4111\t',
  '212 ',
  'sam at ',
  'login: a / ',
  '\u200b4',
  '**1',
  'password,a\n',
  'token=',
  '/reset/a1',
])('20,000 characters of %j take under a tenth of a second', (piece) => {
  const text = piece.repeat(Math.ceil(20000 / piece.length)).slice(0, 20000);
  const times = [1, 2, 3].map(() => {
    const start = performance.now();
    findForms(text);
    return performance.now() - start;
  });
  expect(Math.min(...times)).toBeLessThan(100);
});
