// What a masking plan holds. logic.js adds what is asked about it.
import { NAME_LIMIT } from '../../lib/columnNames.js';

// The words of each choice, as in the file and on the page.
export const USES = {
  keep: 'Keep',
  mask: 'Mask',
  remove: 'Remove',
  year: 'Only the year',
  month: 'Only the year and month',
  tens: 'Round down to 10s',
  hundreds: 'Round down to 100s',
  thousands: 'Round down to 1,000s',
  start: 'Only the first 3 characters',
};
export const isLessExact = (use) =>
  !['', 'keep', 'mask', 'remove'].includes(use);

const count = (name) => ({ name, limit: 9, isNumber: true });

export const shape = {
  key: 'plans',
  item: 'masking plan',
  items: 'masking plans',
  untitled: 'Untitled plan',
  column: 'plan',
  example: 'Orders for the agency',
  fields: {
    file: { name: 'file', limit: 60 },
    unique: count('rows that stand out'),
    whyUnique: { name: 'why these rows can be shared', limit: 200 },
    settings: { name: 'settings', limit: 20 },
  },
  // The rest is worked out.
  partsToPaste: () => ['name', 'use', 'word', 'why'],
  tables: {
    columns: {
      item: 'column',
      items: 'columns',
      limit: 100,
      parts: {
        name: { name: 'column', limit: NAME_LIMIT },
        use: { name: 'what to do with it', choices: USES },
        word: { name: 'made-up name', limit: 40 },
        why: { name: 'why it can stay', limit: 200 },
        found: {
          name: 'looks like',
          choices: {
            name: 'Names',
            email: 'Email addresses',
            phone: 'Phone numbers',
            address: 'Addresses',
            id: 'IDs',
            card: 'Card numbers',
            birth: 'Birth dates',
            text: 'Text that people typed',
          },
        },
        alone: count('rows with a value of their own'),
        hidden: count('rows that show a hidden value'),
        unread: count('values that could not be read'),
      },
    },
  },
};
