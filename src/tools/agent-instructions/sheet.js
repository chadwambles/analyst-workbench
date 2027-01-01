// What an instruction set holds. logic.js adds what is asked about it.
import { FINDINGS } from './names.js';

const text = (name, limit, more) => ({ name, limit, ...more });

export const shape = {
  key: 'sets',
  item: 'instruction set',
  items: 'instruction sets',
  untitled: 'Untitled instruction set',
  ready: 'Ready to try',
  column: 'instruction set',
  number: 'set number',
  rowKind: 'row kind',
  example: 'Weekly report',
  fields: {
    name: text('name', 64),
    does: text('what it does', 400),
    when: text('when to use it', 350),
    whenNot: text('when not to use it', 200),
    needs: text('what it needs', 1000),
    tools: text('what it can use', 1000),
    outside: {
      name: 'reads text from others',
      choices: { no: 'No', yes: 'Yes' },
      start: '',
    },
    result: text('what the result looks like', 1000),
    example: text('example', 4000, { isCode: true, marks: 4, isUnder: true }),
  },
  tables: {
    steps: {
      item: 'step',
      items: 'steps',
      limit: 40,
      parts: {
        step: text('step', 500, { column: 'text' }),
        check: text('how you see that it worked', 300),
        undo: {
          name: 'can it be undone?',
          column: 'can it be undone',
          choices: {
            yes: 'Yes',
            no: 'No',
            nothing: 'It changes nothing',
            agreed: 'No, and it was agreed before',
          },
          start: '',
        },
        stop: text('stop first', 300),
        why: text('why', 200, { isLater: true }),
      },
    },
    nevers: {
      item: 'never',
      items: 'things it may never do',
      limit: 30,
      parts: { never: text('it may never', 300, { column: 'text' }) },
    },
    stops: {
      item: 'moment to stop',
      items: 'moments to stop',
      limit: 30,
      parts: { when: text('stop and ask when', 300, { column: 'text' }) },
    },
    keeps: {
      item: 'reason',
      items: 'reasons',
      limit: 60,
      parts: {
        finding: {
          name: 'finding',
          limit: 40,
          choices: Object.fromEntries(
            Object.entries(FINDINGS).map(([id, { name }]) => [id, name]),
          ),
          start: '',
          isNeeded: true,
        },
        part: text('words', 200, { column: 'text' }),
        why: text("why it's fine", 200, { column: 'why' }),
      },
    },
  },
  // The tables have no headings of their own.
  text: { header: () => undefined },
};
