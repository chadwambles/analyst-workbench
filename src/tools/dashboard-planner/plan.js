// R13 in specs/dashboard-planner.md: the charts for each reader, and where the
// numbers come from.
import { isFilled, plain } from '../../lib/sheet/work.js';
import { toMarkdownResult } from '../../lib/textResult.js';
import { inWords, withEnd } from '../../lib/words.js';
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
  const groups = Map.groupBy(charts, (chart) => plain(chart[part]));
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
  const asked = charts
    .map((chart, index) => ({ ...chart, number: index + 1 }))
    .filter(({ question }) => isFilled(question));
  if (asked.length === 0) return null;
  return {
    title,
    parts: [
      ...groupsOf(asked, 'who', 'Nobody asks for these yet').map((group) => ({
        heading: group.name,
        steps: group.charts.map(inOneLine),
      })),
      {
        heading: 'Where the numbers come from',
        items: groupsOf(asked, 'source', 'No source yet').map((group) => {
          const numbers = group.charts.map(({ number }) => number);
          return `${group.name}: ${numbers.length === 1 ? 'chart' : 'charts'} ${inWords(numbers)}`;
        }),
      },
    ],
  };
}

export function planText(dashboard) {
  const plan = planOf(dashboard);
  return plan ? toMarkdownResult(plan) : '';
}
