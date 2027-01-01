// What a formula holds: its text, what it is for, and a reason for each finding that is
// fine. logic.js adds what is asked about it.
import { LIMITS } from '../../lib/formula/read.js';
import { ROW_NUMBER, TRAPS } from './traps.js';

export const shape = {
  key: 'formulas',
  item: 'formula',
  items: 'formulas',
  untitled: 'Untitled formula',
  column: 'name',
  required: 'formula',
  hasNoRow: true,
  example: 'Price of a product',
  fields: {
    program: {
      name: 'for',
      choices: { excel: 'Excel', sheets: 'Google Sheets' },
      start: 'excel',
    },
    version: {
      name: 'version',
      // Google Sheets has no versions. One that was chosen before stays in, so a text comes
      // back with nothing lost.
      isIn: ({ program, version }) => program !== 'sheets' || version !== '365',
      choices: {
        365: 'Microsoft 365',
        2024: 'Excel 2024',
        2021: 'Excel 2021',
        2019: 'Excel 2019',
        2016: 'Excel 2016',
      },
      start: '365',
    },
    copied: {
      name: 'copied to other cells',
      column: 'copy it',
      choices: {
        no: 'No',
        down: 'Down',
        right: 'To the right',
        both: 'Down and to the right',
      },
    },
    formula: { name: 'formula', limit: LIMITS.characters, isCode: true },
  },
  tables: {
    keeps: {
      item: 'reason',
      items: 'reasons',
      limit: 60,
      parts: {
        trap: {
          name: 'trap',
          choices: Object.fromEntries(TRAPS.map(({ id, name }) => [id, name])),
          // As the finding on HLOOKUP says it.
          also: { [ROW_NUMBER]: 'column' },
          isNeeded: true,
        },
        part: { name: 'part', limit: 200, isNeeded: true },
        why: { name: "why that's fine", limit: 200 },
      },
    },
  },
};
