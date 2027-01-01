import { describe, expect, test } from 'vitest';
import { findForms } from './forms.js';

// Keys are put together here, so that no scanner sees one in this file.
const DASHES = '-'.repeat(5);
const block = (edge, name) => `${DASHES}${edge} ${name}${DASHES}`;
const PRIVATE = `PRIVATE ${'KEY'}`;
const BODY = 'MIIBVgIBADANBgkqhkiG\nQEFAASCAUAwggE8AgEA';
const SIXTEEN = 'a1B2c3D4e5F6g7H8';
const JWT = [
  'eyJhbGciOiJIUzI1NiJ9',
  'eyJzdWIiOiJhYmMifQ',
  'c2lnbmF0dXJlLXg',
].join('.');

// What was found, as [kind, the text at that place, whether it is sure].
const seen = (text, kinds) =>
  findForms(text, kinds).map(({ kind, from, to, isSure }) => [
    kind,
    text.slice(from, to),
    isSure,
  ]);
const digits = (text) => text.replace(/\D/g, '');

// In each row: the text, and the part of it that is private.
describe('AC-7: an email address is replaced', () => {
  test.each([
    ['Write to name@example.com today', 'name@example.com'],
    ['mailto:maria.lopez@example.com', 'maria.lopez@example.com'],
    ['Maria <maria.lopez@example.com> wrote', 'maria.lopez@example.com'],
    ['Ask maria@example.com.', 'maria@example.com'],
    ['Ask her (maria@example.com)', 'maria@example.com'],
    ['MARIA+News@Example.co.uk, please', 'MARIA+News@Example.co.uk'],
    ['maria_lopez-2@mail.example.org', 'maria_lopez-2@mail.example.org'],
  ])('%j', (text, value) => {
    expect(seen(text)).toEqual([['email', value, true]]);
  });
});

describe('AC-8: an email address in words is suggested', () => {
  test.each([
    ['name at example.com', 'name at example.com'],
    ['name [at] example.com', 'name [at] example.com'],
  ])('%j', (text, value) => {
    expect(seen(text)).toEqual([['email', value, false]]);
  });
});

describe('AC-7: a phone number is replaced', () => {
  test.each([
    ['Ring +31 20 794 0123 today', '+31 20 794 0123'],
    ['Ring +44 20 7946 0958 today', '+44 20 7946 0958'],
    ['Ring +14155550132 today', '+14155550132'],
    ['Ring 415-555-0132 today', '415-555-0132'],
    ['Ring 415.555.0132 today', '415.555.0132'],
    ['Ring 415 555 0132 today', '415 555 0132'],
    ['Ring 1-415-555-0132 today', '1-415-555-0132'],
    ['phone 5550132', '5550132'],
    ['tel: 555 0132', '555 0132'],
    ['telephone 555-0132', '555-0132'],
    ['mobile 0612345678', '0612345678'],
    ['cell 555.0132', '555.0132'],
    ['call 555-0132', '555-0132'],
    ['fax: 030 123456', '030 123456'],
    ['WhatsApp 0612 345678', '0612 345678'],
    // 15 digits, the most there can be
    ['phone 123456789012345', '123456789012345'],
  ])('%j', (text, value) => {
    expect(seen(text)).toEqual([['phone', value, true]]);
  });

  // Whether the first bracket is part of it is not in the spec.
  test.each([
    ['Ring (415) 555-0132 today', '4155550132'],
    ['Ring +1 (415) 555-0132 today', '14155550132'],
  ])('%j, with brackets', (text, value) => {
    const found = seen(text);
    expect(found).toHaveLength(1);
    expect([found[0][0], digits(found[0][1]), found[0][2]]).toEqual([
      'phone',
      value,
      true,
    ]);
  });

  test.each([
    ['the first of ten is 1', 'Ring 115-555-0132 today'],
    ['the fourth of ten is 1', 'Ring 415-155-0132 today'],
    ['6 digits after phone', 'phone 555013'],
    ['16 digits after phone', 'phone 1234567890123456'],
    ['16 digits after a plus', 'Ring +1234567890123456 today'],
  ])('not when there is %s', (_, text) => {
    const sure = seen(text).filter(
      ([kind, , isSure]) => kind === 'phone' && isSure,
    );
    expect(sure).toEqual([]);
  });
});

describe('AC-8: a phone number without a country is suggested', () => {
  test.each([
    // 11, 10, 9 and 11 digits in groups, then ten in a row
    ['Ring 020 7946 0958 today', '020 7946 0958'],
    ['Ring 06 1234 5678 today', '06 1234 5678'],
    ['Ring 030 123 456 today', '030 123 456'],
    ['Ring 0161-496-0000 today', '0161-496-0000'],
    ['Ring 1234567890 today', '1234567890'],
    ['Ring 0612345678 today', '0612345678'],
  ])('%j', (text, value) => {
    expect(seen(text)).toEqual([['phone', value, false]]);
  });

  test.each([
    ['8 digits', 'Ring 030 12 345 today'],
    ['12 digits', 'Ring 020 7946 09581 today'],
  ])('not with %s in groups', (_, text) => {
    expect(seen(text, ['phone'])).toEqual([]);
  });
});

describe('AC-7: what looks like a phone number is left alone', () => {
  test.each([
    ['a date', 'We start on 2027-01-04.'],
    ['a date with slashes', 'We start on 01/02/2027.'],
    ['a date with dashes', 'We start on 29-02-2028.'],
    ['a date with a time after it', 'We start on 01/02/2027 10:30.'],
    ['an amount', 'It costs $1,250,000.00 in all.'],
    ['an amount with a comma', 'It costs 12.500,00 in all.'],
    ['a version', 'Use version 10.14.2 of it.'],
    ['an order number', 'It is order 20394857.'],
  ])('%s', (_, text) => {
    expect(seen(text)).toEqual([]);
  });
});

describe('AC-7: a card number is replaced', () => {
  test.each([
    '4111 1111 1111 1111',
    '4111-1111-1111-1111',
    '5555555555554444',
    '378282246310005',
    '3782 822463 10005',
    '6011111111111117',
    '2223003122003222',
    // 13 and 19 digits, the fewest and the most
    '4222222222222',
    '6011111111111111110',
  ])('%s', (value) => {
    expect(seen(`Paid with ${value} today`)).toEqual([['card', value, true]]);
  });

  test.each([
    // The check digit is right in all of these.
    ['starts with 1', '1234567890123452'],
    ['starts with 9', '9100000000000000'],
    ['is part of a longer number', '41111111111111110000'],
    ['has two spaces between its digits', '4111  1111  1111  1111'],
  ])('not when it %s', (_, value) => {
    const found = seen(`Paid with ${value} today`);
    expect(
      found.filter(([kind, , isSure]) => kind === 'card' && isSure),
    ).toEqual([]);
  });
});

describe('AC-8: a card number with a wrong check digit is suggested', () => {
  test.each([
    ['Paid with 4111 1111 1111 1112 today', '4111 1111 1111 1112'],
    ['Paid with 4111-1111-1111-1112 today', '4111-1111-1111-1112'],
    ['card 4111111111111112', '4111111111111112'],
    ['visa 4111111111111112', '4111111111111112'],
    ['Mastercard 5555555555554445', '5555555555554445'],
    ['amex 378282246310006', '378282246310006'],
  ])('%j', (text, value) => {
    expect(seen(text)).toEqual([['card', value, false]]);
  });

  test('AC-7: another long number is left alone', () => {
    expect(seen('It is order 4111111111111112.')).toEqual([]);
  });
});

describe('AC-7: an IBAN is replaced', () => {
  // The remainder of each by 97 is 1.
  test.each([
    'GB82 WEST 1234 5698 7654 32',
    'DE89370400440532013000',
    'NL91 ABNA 0417 1643 00',
    'nl91abna0417164300',
    'nl91 abna 0417 1643 00',
    'FR1420041010050500013M02606',
    'BE68 5390 0754 7034',
    'ES91 2100 0418 4502 0005 1332',
    // 15 signs, the shortest of all countries
    'NO93 8601 1117 947',
  ])('%s', (value) => {
    expect(seen(`Pay to ${value}.`)).toEqual([['iban', value, true]]);
  });
});

describe('AC-8: what is almost an IBAN is suggested', () => {
  test.each([
    ['a wrong check number', 'NL92ABNA0417164300'],
    ['a wrong check number in groups', 'DE88 3704 0044 0532 0130 00'],
    ['one sign too few', 'NL91ABNA041716430'],
    ['one sign too few in groups', 'GB82 WEST 1234 5698 7654 3'],
  ])('%s', (_, value) => {
    expect(seen(`Pay to ${value}.`)).toEqual([['iban', value, false]]);
  });

  test.each([
    ['AC-7: a country that is not in the list', 'ZZ82WEST12345698765432'],
    ['14 signs', 'NL91ABNA041716'],
  ])('%s is left alone', (_, value) => {
    expect(seen(`Pay to ${value}.`)).toEqual([]);
  });
});

describe('AC-7: an account number is replaced', () => {
  test.each([
    ['account number: 12345678', '12345678'],
    ['Account no 12345678', '12345678'],
    ['account # 12345678', '12345678'],
    ['the account is 12345678', '12345678'],
    ['account 1234 5678 9012', '1234 5678 9012'],
    ['acct 123-456-789', '123-456-789'],
    ['a/c 12345678', '12345678'],
    ['routing number 021000021', '021000021'],
    ['routing no: 021000021', '021000021'],
    ['ABA 021000021', '021000021'],
    ['sort code 20-00-00', '20-00-00'],
    // 6 and 17 digits, the fewest and the most
    ['account 123456', '123456'],
    ['account 12345678901234567', '12345678901234567'],
  ])('%j', (text, value) => {
    expect(seen(text)).toEqual([['account', value, true]]);
  });

  test.each([
    ['a year', 'account 2026'],
    ['5 digits', 'account 12345'],
    ['18 digits', 'account 123456789012345678'],
    ['a date', 'account 2027-01-04'],
    ['an amount', 'account $1,250,000.00'],
  ])('%s after account is left alone', (_, text) => {
    expect(seen(text)).toEqual([]);
  });

  test('AC-8: the last digits of an account are suggested', () => {
    // How much of it is marked is not in the spec.
    const found = seen('account ending 4321');
    expect(found).toHaveLength(1);
    const [[kind, value, isSure]] = found;
    expect([kind, isSure]).toEqual(['account', false]);
    expect(value).toContain('4321');
  });
});

describe('AC-7: a Social Security number is replaced', () => {
  test.each([
    ['It is 123-45-6789 for her', '123-45-6789'],
    ['It is 123 45 6789 for her', '123 45 6789'],
    ['SSN 123456789', '123456789'],
    ['SSN: 123-45-6789', '123-45-6789'],
    ['social security 123456789', '123456789'],
    ['TIN 123456789', '123456789'],
    ['tax ID 123456789', '123456789'],
    // The edges of what is given out
    ['It is 001-01-0001 for her', '001-01-0001'],
    ['It is 665-99-9999 for her', '665-99-9999'],
    ['It is 667-45-6789 for her', '667-45-6789'],
    ['It is 899-45-6789 for her', '899-45-6789'],
  ])('%j', (text, value) => {
    expect(seen(text)).toEqual([['ssn', value, true]]);
  });

  test.each([
    '000-12-3456',
    '666-12-3456',
    '900-12-3456',
    '999-12-3456',
    '123-00-4567',
    '123-45-0000',
  ])('AC-8: %s, which is not given out, is suggested', (value) => {
    const found = seen(`It is ${value} for her`);
    expect(found.map(([, text, isSure]) => [text, isSure])).toEqual([
      [value, false],
    ]);
  });

  test.each(['12-345-6789', '1234-56-7890', '123-456-789', '123-45-67890'])(
    '%s, another number with two dashes, is left alone',
    (value) => {
      expect(seen(`It is ${value} for her`)).toEqual([]);
    },
  );
});

describe('AC-7: an ITIN is replaced', () => {
  test.each([
    '912-70-1234',
    '912 70 1234',
    // The edges of the numbers in the middle
    '900-50-1234',
    '900-65-1234',
    '999-88-4321',
    '950-90-1234',
    '950-92-1234',
    '950-94-1234',
    '950-99-1234',
  ])('%s', (value) => {
    expect(seen(`It is ${value} for her`)).toEqual([['itin', value, true]]);
  });

  test('9 digits after the word', () => {
    expect(seen('ITIN 912701234')).toEqual([['itin', '912701234', true]]);
  });

  test.each(['49', '66', '69', '89', '93'])(
    'AC-8: %s in the middle is only suggested',
    (middle) => {
      const value = `912-${middle}-1234`;
      const found = seen(`It is ${value} for her`);
      expect(found.map(([, text, isSure]) => [text, isSure])).toEqual([
        [value, false],
      ]);
    },
  );
});

describe('AC-7: an IP address is replaced', () => {
  test.each([
    '192.168.1.10',
    '203.0.113.255',
    '0.0.0.0',
    '2001:db8::1',
    'fe80::1',
    'FE80::A1B2',
    '2001:0db8:85a3:0000:0000:8a2e:0370:7334',
  ])('%s', (value) => {
    expect(seen(`The server at ${value} is down`)).toEqual([
      ['ip', value, true],
    ]);
  });

  // Whether the port or the range is part of it is not in the spec.
  test.each([
    ['a port', '10.0.0.1:8080'],
    ['a range', '10.0.0.0/24'],
  ])('with %s', (_, value) => {
    const found = seen(`The server at ${value} is down`);
    expect(found).toHaveLength(1);
    expect([found[0][0], found[0][2]]).toEqual(['ip', true]);
    expect(value.startsWith(found[0][1])).toBe(true);
    expect(found[0][1]).toMatch(/^10\.0\.0\.[01]/);
  });

  test.each([
    ['a number above 255', 'The server at 192.168.1.256 is down'],
    ['three numbers', 'The server at 192.168.1 is down'],
    ['a version', 'We run version 10.4.2.1 here'],
    ['a version after v', 'We run v 10.4.2.1 here'],
    ['a release', 'We run release 10.4.2.1 here'],
    ['a build', 'We run build 10.4.2.1 here'],
    ['a time', 'We start at 10:45:30 sharp'],
    ['two colons alone', 'Write it with :: in between'],
  ])('%s is left alone', (_, text) => {
    expect(seen(text, ['ip'])).toEqual([]);
  });
});

describe('AC-7: a link with a key is replaced', () => {
  test.each([
    'https://maria:Winter2027@example.com/files',
    'ftp://admin:geheim9@files.example.com',
    'postgres://app:s3cret@db.example.com/shop',
    'https://example.com/reset?token=abc',
    'https://example.com/a?page=2&access_token=abc',
    'https://example.com/back#id_token=abc',
    'https://example.com/a?X-Amz-Signature=abc',
    'https://example.com/a?sig=abc',
    'https://example.com/a?client_secret=abc',
    'https://example.com/a?password=abc',
    'https://example.com/a?passwd=abc',
    'https://example.com/a?pwd=abc',
    'https://example.com/a?auth=abc',
    'https://example.com/a?credential=abc',
    // 12 signs after key=
    'https://example.com/a?key=abcdefghij12',
  ])('%s', (value) => {
    expect(seen(`Open ${value} first`)).toEqual([['link', value, true]]);
  });

  test.each(['code=abc123', 'key=abc123', 'key=abcdefghij1'])(
    'AC-8: with %s it is suggested',
    (part) => {
      const value = `https://example.com/a?${part}`;
      expect(seen(`Open ${value} first`)).toEqual([['link', value, false]]);
    },
  );

  test.each([
    'https://example.com/',
    'https://example.com/a?id=12&page=2#top',
    'https://example.com/token/secret',
    'https://example.com/a?author=abc',
    'https://example.com/a?tokens=abc',
  ])('%s is left alone', (value) => {
    expect(seen(`Open ${value} first`)).toEqual([]);
  });
});

describe('AC-7: a private key is replaced', () => {
  const whole = (name, body = BODY) =>
    `${block('BEGIN', name)}\n${body}\n${block('END', name)}`;

  test.each([
    ['without more words', whole(PRIVATE)],
    ['of RSA', whole(`RSA ${PRIVATE}`)],
    ['of OpenSSH', whole(`OPENSSH ${PRIVATE}`)],
    ['that is encrypted', whole(`ENCRYPTED ${PRIVATE}`)],
    [
      'of PGP, with an empty line in it',
      whole(`PGP ${PRIVATE} BLOCK`, `\n${BODY}`),
    ],
    ['on one line', whole(PRIVATE).replaceAll('\n', '\\n')],
    ['with Windows line ends', whole(PRIVATE).replaceAll('\n', '\r\n')],
    ['with > in front of each line', whole(PRIVATE).replaceAll('\n', '\n> ')],
    [
      'with spaces in front of each line',
      whole(PRIVATE).replaceAll('\n', '\n    '),
    ],
    [
      'with the end of another kind in it',
      whole(
        `RSA ${PRIVATE}`,
        `${BODY}\n${block('END', 'CERTIFICATE')}\n${BODY}`,
      ),
    ],
  ])('%s', (_, value) => {
    expect(seen(`Here it is:\n${value}\nThanks`)).toEqual([
      ['privatekey', value, true],
    ]);
  });

  test('without an end, to the first empty line', () => {
    const value = `${block('BEGIN', PRIVATE)}\n${BODY}`;
    const [[kind, text, isSure], ...others] = seen(`${value}\n\nThanks for it`);
    expect(others).toEqual([]);
    expect([kind, text.trimEnd(), isSure]).toEqual(['privatekey', value, true]);
  });

  test('without an end, to the end of the text', () => {
    const value = `${block('BEGIN', PRIVATE)}\n${BODY}`;
    expect(seen(value)).toEqual([['privatekey', value, true]]);
  });

  test.each([`PUBLIC ${'KEY'}`, 'CERTIFICATE', `PGP PUBLIC ${'KEY'} BLOCK`])(
    'a block with %s is left alone',
    (name) => {
      expect(seen(whole(name))).toEqual([]);
    },
  );
});

describe('AC-7: a password is replaced, without the word in front', () => {
  test.each([
    ['password: hunter2', 'hunter2'],
    ['Password = hunter2', 'hunter2'],
    ['PASSWORD:hunter2', 'hunter2'],
    ['passwd: hunter2', 'hunter2'],
    ['pwd=Winter2027!', 'Winter2027!'],
    ['pw: hunter2', 'hunter2'],
    ['pass: hunter2', 'hunter2'],
    ['passcode: 482913', '482913'],
    ['PIN: 4821', '4821'],
    ['password: hunter2 and then log in', 'hunter2'],
    ['password: see the vault', 'see'],
    ['passphrase: correct horse battery', 'correct horse battery'],
    ['passphrase: correct horse\nThanks', 'correct horse'],
    ['Server=db1;Password=two words;Database=shop', 'two words'],
  ])('%j', (text, value) => {
    expect(seen(text)).toEqual([['password', value, true]]);
  });

  // Whether the quotes are part of it is not in the spec.
  test.each([
    ['password: "two words" and more', 'two words'],
    ["password = 'two words' and more", 'two words'],
  ])('%j, up to the closing quote', (text, value) => {
    const [[kind, found, isSure], ...others] = seen(text);
    expect(others).toEqual([]);
    expect([kind, found.replace(/^["']|["']$/g, ''), isSure]).toEqual([
      'password',
      value,
      true,
    ]);
  });

  test.each([
    ['the password is hunter2', 'hunter2'],
    ['my passcode is 482913', '482913'],
    ['The PIN is 4821', '4821'],
  ])('AC-8: %j is suggested', (text, value) => {
    expect(seen(text)).toEqual([['password', value, false]]);
  });

  test.each(['pass the salt', 'Reset your password here', 'Forgot password?'])(
    '%j is left alone',
    (text) => {
      expect(seen(text)).toEqual([]);
    },
  );
});

describe('AC-7: an API key is replaced', () => {
  test.each([
    ['Stripe', `sk_${'live_'}${SIXTEEN}`],
    ['GitHub', `gh${'p_'}${SIXTEEN}`],
    ['AWS', `AK${'IA'}ABCD2345EFGH6789`],
    ['Slack', `xo${'xb-'}1234-abcd-${SIXTEEN}`],
    ['GitLab', `gl${'pat-'}${SIXTEEN}`],
    ['Anthropic', `sk-${'ant-'}${SIXTEEN}`],
    ['a longer one than the maker uses now', `gh${'p_'}${SIXTEEN.repeat(8)}`],
    ['a JSON Web Token', JWT],
  ])('a key of %s', (_, value) => {
    expect(seen(`Use ${value} for it`)).toEqual([['key', value, true]]);
  });

  test.each([
    ['api key: abcdefghij12', 'abcdefghij12'],
    ['secret: abcdefghij12', 'abcdefghij12'],
    ['token: abcdefghij12', 'abcdefghij12'],
    ['Bearer abcdefghij12', 'abcdefghij12'],
    ['Authorization: Bearer abcdefghij12', 'abcdefghij12'],
  ])('%j, without the word in front', (text, value) => {
    expect(seen(text)).toEqual([['key', value, true]]);
  });

  test.each([
    [
      'one sign too few',
      `Use sk_${'live_'}${SIXTEEN.slice(1)} for it`,
      `sk_${'live_'}${SIXTEEN.slice(1)}`,
    ],
    [
      'a key that is public',
      `Use pk_${'live_'}${SIXTEEN} for it`,
      `pk_${'live_'}${SIXTEEN}`,
    ],
    ['11 signs after secret', 'secret: abcdefghi12', 'abcdefghi12'],
    ['6 signs after token', 'token: abc123', 'abc123'],
  ])('AC-8: %s is suggested', (_, text, value) => {
    expect(seen(text)).toEqual([['key', value, false]]);
  });

  test.each(['the secret of success', 'a token of thanks'])(
    '%j is left alone',
    (text) => {
      expect(seen(text)).toEqual([]);
    },
  );
});

describe('R8: matches never overlap', () => {
  test.each([
    [
      'a link wins from the email address in it',
      'https://maria:Winter2027@example.com/a',
      'link',
    ],
    [
      'an IBAN wins from the numbers in it',
      'DE89 3704 0044 0532 0130 00',
      'iban',
    ],
  ])('%s', (_, text, kind) => {
    expect(seen(text)).toEqual([[kind, text, true]]);
  });

  test('with the same length, a key goes before a password', () => {
    const value = `sk_${'live_'}${SIXTEEN}`;
    expect(seen(`password: ${value}`)).toEqual([['key', value, true]]);
  });

  test('they come in the order of the text', () => {
    const text =
      'From 10.20.30.40, ask maria@example.com, +44 20 7946 0958, then 10.20.30.40';
    expect(seen(text).map(([kind]) => kind)).toEqual([
      'ip',
      'email',
      'phone',
      'ip',
    ]);
  });

  test('only the kinds that were asked for', () => {
    const text = 'From 10.20.30.40, ask maria@example.com';
    expect(seen(text, ['email'])).toEqual([
      ['email', 'maria@example.com', true],
    ]);
    expect(seen(text, ['ip'])).toEqual([['ip', '10.20.30.40', true]]);
  });
});

describe('R8: edges of a text', () => {
  test.each([
    ['empty', ''],
    ['only spaces', ' \n\t '],
    ['one sign', '@'],
    ['a formula', '=SUM(A1:B2)'],
    ['a handle', 'Ask @maria about it'],
    ['accents and an emoji', 'Où est le café ? \u{1F680}'],
  ])('nothing in %s', (_, text) => {
    expect(seen(text)).toEqual([]);
  });

  test('places count right after an emoji and a Windows line end', () => {
    const text = '\u{1F680}é\r\nname@example.com';
    // The emoji counts as 2, then é, \r and \n
    expect(findForms(text)[0]).toMatchObject({ from: 5, to: 21 });
  });
});
