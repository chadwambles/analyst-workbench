// What the reader of the repairs found: real values that the rules passed over after the
// false alarms were taken out. R8 in specs/safe-to-paste.md.
import { expect, test } from 'vitest';
import { withoutEnd } from './ends.js';
import { findForms } from './forms.js';

const seen = (text) =>
  findForms(text).map(({ kind, from, to, isSure }) => [
    kind,
    text.slice(from, to),
    isSure,
  ]);

const passwordsIn = (text) =>
  seen(text)
    .filter(([kind]) => kind === 'password')
    .map(([, words]) => words);

test('a long column of passwords is read to its end', () => {
  const rows = Array.from({ length: 900 }, (_, at) => `user${at},Kite-${at}-x`);
  const all = passwordsIn(`user,password\n${rows.join('\n')}`);
  expect(all).toHaveLength(900);
  expect(all.at(-1)).toBe('Kite-899-x');
});

test('a comma between quotes, or an odd row, ends no column', () => {
  const text =
    'user,name,password\nines,"Park, Ines",Plum-Kite-77\nodd,row\nebba,Ebba,Fern-Lake-31\n';
  expect(passwordsIn(text)).toEqual(['Plum-Kite-77', 'Fern-Lake-31']);
});

test('a quote that is never closed is an ordinary sign', () => {
  const text = 'user,password\n"ines,Plum-Kite-77';
  expect(passwordsIn(text)).toEqual(['Plum-Kite-77']);
});

test('another table under it has its own column', () => {
  const text =
    'user,password\nines,Plum-Kite-77\npassword,user\nFern-Lake-31,ebba';
  expect(passwordsIn(text)).toEqual(['Plum-Kite-77', 'Fern-Lake-31']);
});

test('what comes after an empty line is no column', () => {
  const text = 'user,password\nines,Plum-Kite-77\n\nhello,Lake-31-Fern';
  expect(passwordsIn(text)).toEqual(['Plum-Kite-77']);
});

test('only letters count under "password", and not under "pass"', () => {
  expect(passwordsIn('user,password\nines,sunshine')).toEqual(['sunshine']);
  expect(passwordsIn('test,pass\nlogin,sunshine')).toEqual([]);
});

test.each(['$ummer2026!', 'Summer(2026)', '"[Kite-77"', 'secret', 'private!'])(
  'password: %s is suggested, because it can be one',
  (value) => {
    const [found] = seen(`password: ${value}`);
    expect(found[0]).toBe('password');
    expect(found[2]).toBe(false);
  },
);

test.each([
  '$DB_PASSWORD',
  '$password',
  'hash(password)',
  'getpass.getpass()',
  '[your password]',
])('password: %s is code or a place to fill in', (value) => {
  expect(seen(`password: ${value}`)).toEqual([]);
});

test.each([
  'node 10.20.30.40 is down',
  'mysql 10.0.0.5',
  'Node: 10.0.0.12',
  'server 2019 10.0.0.5',
])('the address in %s is suggested', (text) => {
  expect(seen(text)).toEqual([['ip', /10\.[\d.]+/.exec(text)[0], false]]);
});

test.each([
  'Maxine: 2125550147',
  'Max 2125550147',
  'Clint 2125550147',
  'printer 2125550147',
  'contact point 2125550147',
])('the number in %s is suggested', (text) => {
  expect(seen(text)).toEqual([['phone', '2125550147', false]]);
});

test.each([
  'created_at: 1767225600',
  'expiresIn=1767225600',
  'timestamp 1767225600',
  'max_id: 1767225600',
  'int 1767225600',
])('the number in %s is the time of a computer', (text) => {
  expect(seen(text)).toEqual([]);
});

test.each(['appkey', 'authkey', 'licensekey', 'accountkey', 'api_key', 'key'])(
  'a link with ?%s= has a key in it',
  (name) => {
    expect(seen(`https://vexlo.io/a?${name}=abcdef123456`)).toEqual([
      ['link', `https://vexlo.io/a?${name}=abcdef123456`, true],
    ]);
  },
);
test('a name that only ends in "key", or is of a list, is suggested', () => {
  for (const name of ['turkey', 'primary_key', 'group_token'])
    expect(seen(`https://vexlo.io/a?${name}=abcdef123456`)).toEqual([
      ['link', `https://vexlo.io/a?${name}=abcdef123456`, false],
    ]);
  expect(seen('https://vexlo.io/a?sort_key=abcdef123456')).toEqual([]);
});

test('a bracket from the text around a link is no part of it', () => {
  const link = 'https://vexlo.io/a(b)?token=abc123';
  expect(seen(`(see ${link})).`)[0][1]).toBe(link);
});

test('signs at the end go, and no others', () => {
  expect(withoutEnd('a.b..', '.')).toBe('a.b');
  expect(withoutEnd('...', '.')).toBe('');
});

test.each([
  ['periods after "token:"', `token: ${'.'.repeat(49000)}x`],
  ['brackets after a link', `https://a${')'.repeat(49000)}`],
  ['brackets after a key', `api_key: ${')'.repeat(49000)}x`],
  ['periods in a link', `https://a${'.'.repeat(49000)}x`],
  ['commas under a password', `a,password\n${'a,'.repeat(24000)}`],
])('%s are quick', (_, text) => {
  const start = performance.now();
  findForms(text);
  expect(performance.now() - start).toBeLessThan(1000);
});
