import { describe, expect, test } from 'vitest';
import { CAN_MISS, linesOf } from './findings.js';
import { withCheck } from './mask.js';
import { maskText, planOf } from './testPlan.js';

// What an eighth breaker found: gaps in what the page says, and more name headings.

describe('text that people typed, under a heading that does not say so', () => {
  const LOG =
    'Behaviour Log,Owner\nSpoke to Mary Okonkwo about the late fee ODD,Okonkwo\nParent asked for a new form to sign,x\nRaj Patel will bring the papers on Monday,Patel\n';
  test.each(['ola@example.com', '212-555-0142', '192.168.1.20', ''])(
    'has its line, with "%s" in it',
    (odd) => {
      const columns = [{ name: 'Behaviour Log', use: 'remove' }, 'Owner'];
      const result = maskText(LOG.replace('ODD', odd), columns);
      const plan = withCheck(planOf({}, columns), result);
      expect(plan.columns[0].found).toBe('text');
      expect(linesOf(plan, ['Behaviour Log', 'Owner'])).toContain(
        'People typed the text in "Behaviour Log". Names in it weren\'t looked for in the other columns.',
      );
    },
  );

  test('addresses and phone numbers with many words are still what they are', () => {
    const { found } = maskText(
      'Site,Phone\n"12 Main Street, Springfield, IL 62701 USA",home +1 212 555 0142 after 6\n',
      ['Site', 'Phone'],
    );
    expect(found).toEqual({ Site: 'address', Phone: 'phone' });
  });
});

describe('usernames from two columns with a name', () => {
  test.each([
    ['Forename(s)', 'Surname'],
    ['First Name(s)', 'Last Name'],
    ['First Name', 'Last Name/Surname'],
    ['Prénom', 'Nom de famille'],
    ['First Name', 'Paternal Surname'],
    ['Nombre(s)', 'Primer apellido'],
    ['Member First Name', 'Last Name'],
    ['Q3_First name', 'Q4_Last name'],
    ['Rufname', 'Familienname'],
    ['Cust_FN', 'Cust_LN'],
  ])('%s and %s', (first, last) => {
    const { matches } = maskText(
      `${first},${last},Login\nTomasz,Wisniewski,twisniewski\n`,
      [
        { name: first, use: 'mask', word: 'Aa' },
        { name: last, use: 'mask', word: 'Bb' },
        'Login',
      ],
    );
    expect(matches).toMatchObject([{ kind: 'username', text: 'twisniewski' }]);
  });

  test('two people keep their own names when the headings tell them apart', () => {
    const { matches } = maskText(
      'patient_first,patient_last,doctor_first,doctor_last,Login\nTomasz,Wisniewski,Noor,Haddad,thaddad\n',
      [
        { name: 'patient_first', use: 'mask', word: 'Aa' },
        { name: 'patient_last', use: 'mask', word: 'Bb' },
        { name: 'doctor_first', use: 'mask', word: 'Cc' },
        { name: 'doctor_last', use: 'mask', word: 'Dd' },
        'Login',
      ],
    );
    expect(matches).toEqual([]);
  });
});

test.each([
  "Dates, unless the heading says that they're birth dates",
  'The exact values of a column that you only make less exact',
  "A name next to a number or other text, in a column that doesn't look like names",
  'Parts of an address, such as a street or a name, and an address with other abbreviations',
])('the page says that it can miss: %s', (line) => {
  expect(CAN_MISS).toContain(line);
});
