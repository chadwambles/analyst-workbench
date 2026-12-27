import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A capacity plan for the tests of this folder and of e2e, Ready apart from what is
// given. people: [role or parts], with 5.1 days each unless they say otherwise, as
// under R8 in the spec. tasks: [text or parts], where person is the number of a
// person. The ids are p1, p2 and t1, t2.
export const planOf = (
  fields = {},
  people = ['Developer', 'Tester'],
  tasks = ['Refund screen'],
) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Mine',
  days: '10',
  hours: '8',
  spare: '20',
  ...fields,
  people: people.map((person, index) =>
    newRow(sheet, 'people', `p${index + 1}`, {
      who: 'Tester',
      off: '2',
      meetings: '5',
      duties: '3',
      ...(typeof person === 'string' ? { who: person } : person),
    }),
  ),
  tasks: tasks.map((task, index) => {
    const { person, ...parts } = typeof task === 'string' ? { task } : task;
    return newRow(sheet, 'tasks', `t${index + 1}`, {
      task: 'Refund screen',
      size: '1',
      ...parts,
      person: person ? `p${person}` : '',
    });
  }),
});

// The capacity plan under "Exports" in the spec.
export const JUNE = planOf(
  { title: 'Two weeks in June' },
  [
    { who: 'Developer 1', off: '0', meetings: '5', duties: '' },
    { who: 'Developer 2', off: '2', meetings: '5', duties: '3' },
    { who: 'Tester', off: '1', meetings: '4', duties: '4' },
  ],
  [
    { task: 'Refund screen', size: '6', person: 1, backup: 'yes' },
    { task: 'New receipt', size: '4', person: 2, backup: 'yes' },
    { task: 'Test the refunds', size: '3', person: 3, backup: 'no' },
    { task: 'Clean up old orders', size: '2' },
  ],
);
export const JUNE_TEXT = `## Two weeks in June

- **Workdays:** 10
- **Hours in a workday:** 8
- **Room for surprises:** 20

### People

| Who | Days off | Meetings | Other duties | Left for work |
| --- | --- | --- | --- | --- |
| Developer 1 | 0 | 5 |  | 7 |
| Developer 2 | 2 | 5 | 3 | 5.1 |
| Tester | 1 | 4 | 4 | 5.8 |

### Tasks

| Task | Size in days | Who does it | Can someone else do it |
| --- | --- | --- | --- |
| Refund screen | 6 | 1. Developer 1 | Yes |
| New receipt | 4 | 2. Developer 2 | Yes |
| Test the refunds | 3 | 3. Tester | No, only this person |
| Clean up old orders | 2 |  |  |
`;

// The same plan as people read it, see R12. Whether the last part is a line or has
// a heading of its own is not in the spec, so both fit.
export const JUNE_COPY =
  /^# Two weeks in June\n\nWe have 17\.9 days for work, and 15 are planned\.\n\n## Developer 1: 7 days left for work\n\n- Refund screen: 6 days\.\n\n## Developer 2: 5\.1 days left for work\n\n- New receipt: 4 days\.\n\n## Tester: 5\.8 days left for work\n\n- Test the refunds: 3 days\. Nobody else can do it\.\n\n## Anyone on the team\n\n- Clean up old orders: 2 days\.\n\n(?:## Room for surprises\n\n|[-*] \*\*Room for surprises:\*\* )20 percent of the time stays free\.\n?$/;
export const JUNE_PLAIN =
  /^Two weeks in June\n\nWe have 17\.9 days for work, and 15 are planned\.\n\nDeveloper 1: 7 days left for work\n- Refund screen: 6 days\.\n\nDeveloper 2: 5\.1 days left for work\n- New receipt: 4 days\.\n\nTester: 5\.8 days left for work\n- Test the refunds: 3 days\. Nobody else can do it\.\n\nAnyone on the team\n- Clean up old orders: 2 days\.\n\nRoom for surprises(?:\n|: )20 percent of the time stays free\.\n?$/;
