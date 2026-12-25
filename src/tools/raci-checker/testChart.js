import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A chart for the tests. roles: [name] or [[name, keep]]. tasks: [[text, does,
// answers, asked, told, keep]]. The ids are r1, r2 and t1, t2.
export const chartOf = (roles = [], tasks = [], parts = {}) => ({
  ...createItem(sheet, 'chart', '2027-05-20T09:00:00.000Z'),
  title: 'Yearly report',
  roles: roles.map((role, index) => {
    const [name, keep = ''] = [role].flat();
    return newRow(sheet, 'roles', `r${index + 1}`, { name, keep });
  }),
  tasks: tasks.map(
    (
      [text, does = '', answers = '', asked = '', told = '', keep = ''],
      index,
    ) =>
      newRow(sheet, 'tasks', `t${index + 1}`, {
        text,
        does,
        answers,
        asked,
        told,
        keep,
      }),
  ),
  ...parts,
});

// Tasks that the Editor does. answers: who answers for each of them.
export const answeredBy = (answers) =>
  answers.map((name, index) => [`Task ${index + 1}`, 'Editor', name]);

// The chart under "Exports" in the spec.
export const REPORT = chartOf(
  ['Manager', 'Editor', 'Designer'],
  [
    ['Collect the numbers', 'Editor', 'Manager', '', 'Designer'],
    ['Write the text', 'Editor', 'Editor', 'Manager'],
    ['Lay out the pages', 'Designer', 'Editor', '', 'Manager'],
  ],
);
