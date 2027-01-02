// What a prompt holds: its text, what it is for, and a reason for each finding that is
// fine. logic.js adds what is asked about it.
import { FINDINGS } from './findings.js';

export const MOST_CHARACTERS = 20000;

export const shape = {
  key: 'prompts',
  item: 'prompt',
  items: 'prompts',
  untitled: 'Untitled prompt',
  ready: 'Try it',
  column: 'prompt name',
  hasNoRow: true,
  example: 'Reply to a complaint',
  fields: {
    use: {
      name: 'what it is for',
      choices: { once: 'One-time question', again: 'Used again' },
      start: '',
    },
    prompt: {
      name: 'prompt',
      limit: MOST_CHARACTERS,
      isCode: true,
      marks: 4,
    },
  },
  tables: {
    keeps: {
      item: 'reason',
      items: 'reasons',
      limit: 60,
      parts: {
        finding: {
          name: 'finding',
          limit: 40,
          choices: Object.fromEntries(
            FINDINGS.map(({ id, name }) => [id, name]),
          ),
          start: '',
          isNeeded: true,
        },
        part: { name: 'words', limit: 200 },
        why: { name: "why it's fine", limit: 200 },
      },
    },
  },
};
