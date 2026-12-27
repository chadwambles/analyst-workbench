import { describe, expect, test } from 'vitest';
import {
  addAddress,
  addNames,
  looksLikeNames,
  nameGroups,
  namesIn,
} from './names.js';

// What is worked out from a name or an address, one rule at a time. What a visitor
// sees of it is in matches.test.js and leaks.test.js. All names are invented.

const empty = () => ({
  words: new Set(),
  usernames: new Set(),
  shortNames: new Set(),
  joined: new Set(),
  oneWord: new Set(),
});
const fromName = (name) => {
  const hidden = empty();
  namesIn(name).forEach((units) => addNames(units, hidden));
  return hidden;
};
const fromAddress = (address) => {
  const hidden = empty();
  addAddress(address, hidden);
  return hidden;
};
const sorted = (set) => [...set].sort();

describe('AC-66: an email address', () => {
  test('with a first and a last name', () => {
    const { words, usernames, oneWord } = fromAddress('mary.okonkwo@a.example');
    expect(sorted(words)).toEqual(['mary', 'okonkwo']);
    expect(usernames).toContain('maryokonkwo');
    expect(usernames).toContain('mokonkwo');
    expect(usernames).toContain('okonkwom');
    expect(sorted(oneWord)).toEqual([]);
  });

  test('its label and its number are no part of the name', () => {
    const { words, usernames } = fromAddress('mary.okonkwo84+news25@a.example');
    expect(sorted(words)).toEqual(['mary', 'okonkwo']);
    expect(usernames).toContain('maryokonkwo');
    expect(usernames).toContain('maryokonkwo84');
    expect([...usernames].join(' ')).not.toMatch(/news|25/);
  });

  test('a number in the middle stays where it is', () => {
    expect(fromAddress('mary7okonkwo84@a.example').usernames).toContain(
      'mary7okonkwo',
    );
  });

  test('one long word is a login, and can be two words elsewhere', () => {
    const { words, usernames, oneWord } = fromAddress('mokonkwo@a.example');
    expect(sorted(words)).toEqual([]);
    expect(sorted(usernames)).toEqual(['mokonkwo']);
    expect(sorted(oneWord)).toEqual(['mokonkwo']);
  });

  test('with 7 letters it is too short to be two words', () => {
    const { usernames, oneWord } = fromAddress('mokonkw@a.example');
    expect(sorted(usernames)).toEqual(['mokonkw']);
    expect(sorted(oneWord)).toEqual([]);
  });

  test.each(['mary', 'price'])('%s is a word that is asked about', (word) => {
    expect(sorted(fromAddress(`${word}@a.example`).words)).toEqual([word]);
  });

  test('two letters count with their number, and one letter never', () => {
    const short = fromAddress('bo7@a.example');
    expect(sorted(short.words)).toEqual(['bo']);
    expect(sorted(short.usernames)).toEqual(['bo7']);
    expect(fromAddress('b@a.example')).toEqual(empty());
  });

  test('an initial is no word', () => {
    const { words, usernames } = fromAddress('m.okonkwo@a.example');
    expect(sorted(words)).toEqual(['okonkwo']);
    expect(usernames).toContain('mokonkwo');
  });

  test('a short word next to an initial says nothing', () => {
    expect(sorted(fromAddress('m.lee@a.example').words)).toEqual([]);
  });

  test('parts with a number inside them are no names', () => {
    expect(sorted(fromAddress('mary.o2konkwo@a.example').words)).toEqual([]);
  });

  test.each(['info', 'info.mary', 'support'])(
    '%s is shared, and is nobody',
    (local) => {
      expect(fromAddress(`${local}@a.example`)).toEqual(empty());
    },
  );
});

describe('AC-64 and AC-66: a name', () => {
  test('with words that link it', () => {
    const { words, usernames } = fromName('Anna van der Berg');
    expect(sorted(words)).toEqual(['anna', 'berg', 'vanderberg']);
    expect(usernames).toContain('avdberg');
    expect(usernames).toContain('avanderberg');
    expect(usernames).toContain('aberg');
  });

  test('such a word at the end is a name', () => {
    expect(sorted(fromName('Anna Van').words)).toEqual(['anna', 'van']);
  });

  test('with three letters its username is only for a whole cell', () => {
    const { usernames, shortNames } = fromName('Jenny Wu');
    expect(shortNames).toContain('jwu');
    expect(usernames).not.toContain('jwu');
    expect(usernames).toContain('jennyw');
  });

  test('with a middle name', () => {
    const { usernames } = fromName('Mary Ann Okonkwo');
    ['mokonkwo', 'maokonkwo', 'okonkwoma', 'okonkwom', 'maryaokonkwo'].forEach(
      (name) => expect(usernames).toContain(name),
    );
  });

  test('of one script without spaces, from two signs on', () => {
    expect(sorted(fromName('\u738b\u5c0f\u660e').joined)).toEqual([
      '\u738b\u5c0f\u660e',
    ]);
    expect(sorted(fromName('\u738b').joined)).toEqual([]);
  });

  test('two people with one last name', () => {
    expect(fromName('Ann and Raj Patel').usernames).toContain('apatel');
  });

  test('"mum: Sunita, dad: Vikram" has both, by themselves', () => {
    const { words, usernames } = fromName('mum: Sunita, dad: Vikram');
    expect(words).toContain('sunita');
    expect(words).toContain('vikram');
    expect(usernames).not.toContain('svikram');
  });

  test.each([
    ['Mary Okonkwo', true],
    ['J Thornbury', true],
    ['Okonkwo', false],
    ['Mary Office', false],
    ['Mary Ann Jane Rose Okonkwo', false],
  ])('looks like one: %s, %s', (text, looks) => {
    expect(looksLikeNames(namesIn(text)[0], text)).toBe(looks);
  });
  test('one word looks like one behind a title', () => {
    expect(looksLikeNames([['thornbury']], 'Mr Thornbury')).toBe(true);
  });
});

describe('AC-64: which columns make one name', () => {
  const groupsOf = (...names) =>
    nameGroups(names.map((name) => ({ name, isHidden: true }))).map((group) =>
      group.map(({ name }) => name),
    );

  test.each([
    [['last_name', 'first_name'], [['first_name', 'last_name']]],
    [
      ['Middle name', 'Last name', 'First name'],
      [['First name', 'Middle name', 'Last name']],
    ],
    [
      [
        'Patient first name',
        'Doctor last name',
        'Patient last name',
        'Doctor first name',
      ],
      [
        ['Patient first name', 'Patient last name'],
        ['Doctor first name', 'Doctor last name'],
      ],
    ],
    [
      ['First name', 'Preferred name', 'Last name'],
      [
        ['First name', 'Last name'],
        ['Preferred name', 'Last name'],
      ],
    ],
    [['Member first name', 'Doctor last name'], []],
    [['First name', 'City'], []],
  ])('%j', (names, groups) => {
    expect(groupsOf(...names)).toEqual(groups);
  });

  // The first name stands first, whichever column comes first in the file.
  test.each([
    [['Name', 'Surname'], 'Name Surname'],
    [['Surname', 'Name'], 'Name Surname'],
    [['Name', 'First name'], 'First name Name'],
    [['First name', 'Name'], 'First name Name'],
    [['Last name', 'Member first name'], 'Member first name Last name'],
  ])('%j belong together', (names, together) => {
    const groups = groupsOf(...names).map((group) => group.join(' '));
    expect(new Set(groups)).toEqual(new Set([together]));
  });

  test('nothing is worked out when all of it is kept', () => {
    const columns = ['First name', 'Last name'].map((name) => ({ name }));
    expect(nameGroups(columns)).toEqual([]);
    columns[1].isHidden = true;
    expect(nameGroups(columns)).toEqual([columns]);
  });
});
