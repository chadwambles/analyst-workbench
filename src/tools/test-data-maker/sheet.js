// What a data set holds. logic.js adds what is asked about it.
import { DATABASES } from '../../lib/sqlNames.js';

export const KINDS = {
  count: 'Counts up',
  first: 'First name',
  last: 'Last name',
  full: 'Full name',
  email: 'Email address',
  phone: 'Phone number',
  company: 'Company',
  street: 'Street and number',
  city: 'City',
  zip: 'ZIP code',
  country: 'Country',
  whole: 'Whole number',
  amount: 'Amount',
  date: 'Date',
  time: 'Date and time',
  yesno: 'Yes or no',
  list: 'One from a list',
  text: 'Sentence',
};

export const shape = {
  key: 'sets',
  item: 'data set',
  items: 'data sets',
  untitled: 'Untitled data set',
  column: 'data set',
  example: 'Customers for the sign-up form',
  fields: {
    table: { name: 'table', limit: 100 },
    rows: { name: 'rows', limit: 6, isNumber: true, start: '20' },
    variant: { name: 'version', limit: 7, isNumber: true, start: '1' },
    awkward: {
      name: 'awkward rows',
      choices: { yes: 'Mix them in', no: 'Leave them out' },
      start: 'yes',
    },
    whyNone: { name: "why you're leaving them out", limit: 200 },
    database: {
      name: 'database',
      choices: Object.fromEntries(
        Object.entries(DATABASES).map(([id, { words }]) => [id, words]),
      ),
      start: 'postgresql',
    },
    script: {
      name: 'script',
      choices: {
        rows: 'Only add the rows',
        table: 'Create the table first',
      },
      start: 'rows',
    },
  },
  tables: {
    columns: {
      item: 'column',
      items: 'columns',
      limit: 50,
      parts: {
        name: { name: 'column', limit: 100 },
        kind: { name: 'what is in it', choices: KINDS },
        low: { name: 'lowest', limit: 20 },
        high: { name: 'highest', limit: 20 },
        most: { name: 'longest', limit: 5, isNumber: true },
        rule: {
          name: 'rule',
          choices: {
            filled: 'Always filled',
            empty: 'Can be empty',
            unique: 'Never the same twice',
          },
          start: 'filled',
        },
        list: { name: 'choices', limit: 500 },
      },
    },
  },
};
