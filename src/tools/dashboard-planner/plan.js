// R13 in specs/dashboard-planner.md: the charts for each reader, and where the
// numbers come from.
import { isFilled, plain } from '../../lib/sheet/work.js';
import { toMarkdownResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { sheet } from './logic.js';

const { choices } = sheet.tables.charts.parts.often;

const inOneLine = ({ question, often, act }) =>
  [
    withEnd(question),
    often && `${choices[often]}.`,
    isFilled(act) && `When it changes: ${withEnd(act, '.')}`,
  ]
    .filter(Boolean)
    .join(' ');

// [{ name, charts }], one for each text in this part, with the first one's words.
// Charts without any come last, under none.
function groupsOf(charts, part, none) {
  const groups = new Map();
  for (const chart of charts) {
    const key = plain(chart[part]);
    groups.set(key, [...(groups.get(key) ?? []), chart]);
  }
  const rest = groups.get('');
  groups.delete('');
  return [
    ...[...groups.values()].map((group) => ({
      name: group[0][part].trim(),
      charts: group,
    })),
    ...(rest ? [{ name: none, charts: rest }] : []),
  ];
}

// See TextResult. Null while no chart has a question.
export function planOf({ title, charts }) {
  const asked = charts.filter(({ question }) => isFilled(question));
  if (asked.length === 0) return null;
  return {
    title,
    parts: [
      ...groupsOf(asked, 'who', 'No reader yet').map((group) => ({
        heading: group.name,
        steps: group.charts.map(inOneLine),
      })),
      {
        heading: 'Where the numbers come from',
        items: groupsOf(asked, 'source', 'No source yet').map(
          (group) =>
            `${group.name}: ${group.charts.map(({ question }) => withEnd(question)).join(' ')}`,
        ),
      },
    ],
  };
}

export function planText(dashboard) {
  const plan = planOf(dashboard);
  return plan ? toMarkdownResult(plan) : '';
}
