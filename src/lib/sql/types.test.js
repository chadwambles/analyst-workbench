import { expect, test } from 'vitest';
import { byWords, plain, readType, TYPES } from './types.js';

test.each([
  ['Text', 'text'],
  ['  date AND   time ', 'datetime'],
  ['Yes or no', 'yesno'],
  ['yes/no', 'yesno'],
  ['varchar(20)', 'text'],
  ['varchar(1)', 'text'],
  ['CHARACTER VARYING (20)', 'text'],
  ["enum('a','b')", 'text'],
  ['decimal(10, 2)', 'number'],
  ['int unsigned', 'number'],
  ['int(11) unsigned zerofill', 'number'],
  ['unsigned', null],
  ['int unsigned x', null],
  ['timestamp(6) with time zone', 'datetime'],
  ['timestamp(6)with time zone', 'datetime'],
  ['bit', 'yesno'],
  ['bit(1)', 'yesno'],
  ['bit(8)', 'other'],
  ['bit(10)', 'other'],
  ['tinyint', 'number'],
  ['tinyint( 1 )', 'yesno'],
  ['tinyint(4)', 'number'],
  ['smallint(1)', 'number'],
  ['integer[]', 'other'],
  ['int[3]', 'other'],
  ['int[13] ', 'other'],
  ['integer ARRAY', 'other'],
  ['integer[] not null', null],
  ['array', null],
  ['shape', null],
  ['toString', null],
  ['', null],
])('"%s" is %s', (text, type) => {
  expect(readType(text, 'postgresql')).toBe(type);
});

test.each([
  ['timestamp', 'datetime', 'other', 'datetime'],
  ['money', 'other', 'number', 'number'],
  ['datetime', 'datetime', 'datetime', 'datetime'],
  ['int', 'number', 'number', 'number'],
])('%s depends on the database', (text, postgresql, sqlserver, mysql) => {
  expect(readType(text, 'postgresql')).toBe(postgresql);
  expect(readType(text, 'sqlserver')).toBe(sqlserver);
  expect(readType(text, 'mysql')).toBe(mysql);
});

test('words are compared without their spaces and capitals', () => {
  expect(plain(' Date \n and  TIME ')).toBe('date and time');
  expect(byWords(TYPES, 'date and time')).toBe('datetime');
  expect(byWords(TYPES, 'nothing')).toBe(null);
});
