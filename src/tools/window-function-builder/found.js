// What can be wrong with an answer. Rule R11.
import { columnIn, groupsIn, hasOrder, isSameName } from './plan.js';

// The first column of the order that is also one to start again for, or undefined.
export function inBoth(query) {
  if (!hasOrder(query)) return undefined;
  const { names = [] } = groupsIn(query);
  return query.order.find((row) => {
    const column = columnIn(row.name);
    return !column.problem && names.some((one) => isSameName(one, column));
  });
}

export function findingsOf(query) {
  const both = inBoth(query);
  return [
    ...(hasOrder(query) && query.ties === 'any'
      ? [
          {
            id: 'chance',
            line: 'Rows that are alike can change places each time you run it.',
          },
        ]
      : []),
    ...(both
      ? [
          {
            id: 'both',
            line: `${both.name.trim()} is the same for every row in its group, so it can't decide the order.`,
          },
        ]
      : []),
  ];
}

export const FOUND = { chance: 'Left to chance', both: 'In both' };
