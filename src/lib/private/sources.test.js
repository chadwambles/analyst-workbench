import { expect, it } from 'vitest';
import * as countries from './countries.js';
import * as starts from './starts.js';

const DAY = /^20\d\d-\d\d-\d\d$/;
it('says when the forms of keys and the lengths of IBANs were read, and where', () => {
  expect(starts.KEYS_READ).toMatch(DAY);
  expect(countries.IBANS_READ).toMatch(DAY);
  expect(countries.IBANS_FROM).toMatch(/^https:\/\//);
  expect(countries.IBANS_RELEASE).not.toBe('');
});
it('says for each start and form of a key where it comes from', () => {
  const all = [
    ...starts.KEY_STARTS,
    ...starts.PUBLIC_STARTS,
    ...starts.KEY_FORMS,
    ...starts.SECRET_PATHS,
    starts.PRIVATE_KEY,
  ];
  expect(all.length).toBeGreaterThan(20);
  for (const one of all)
    expect(one.address ?? '', JSON.stringify(one)).toMatch(/^https:\/\//);
});
