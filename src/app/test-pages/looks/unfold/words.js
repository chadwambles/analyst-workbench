// The words of the three tools that their screens keep to themselves, as they are
// in the index.jsx of each tool, and what this look shows of a row on a phone.
const goes = (steps, value) => {
  if (value === 'end') return 'The end';
  const place = steps.findIndex(({ id }) => id === value);
  return place === -1 ? '' : `${place + 1}`;
};

// empty: the first screen. details: the parts that show only in an open row.
// short: the second line of a closed row on a phone: [{ part, before, words }].
// main: the parts that can be its first line. The first with text is.
export const toolWords = {
  'risk-log': {
    empty: {
      heading: 'What could go wrong?',
      text: 'For each risk, write the cause, what could happen, and what that would lead to. The tool points out worries too vague to act on, high risks with no next step, and things that have already happened.',
    },
    skillItem: 'a risk log',
    details: ['trigger', 'keep'],
    main: ['event', 'cause', 'effect'],
    short: (row) =>
      ['chance', 'impact', 'owner'].map((part) => ({
        part,
        words: row.cells.find((cell) => cell.part === part).words,
      })),
  },
  'vendor-scorecard': {
    empty: {
      heading: 'Which one should you buy?',
      text: 'List what you need and how much it matters. Then score two to four products, with proof for each score. The tool adds up the points, and flags a score without proof, a product that misses a must-have, and totals that are too close to call.',
    },
    skillItem: 'a vendor scorecard',
    details: [],
    main: ['need'],
    short: ({ cells }) =>
      cells
        .filter(({ part }) => part === 'weight' || part.startsWith('score'))
        .map(({ part, product, value, words }) => ({
          part,
          before: product && `${product}:`,
          words: product ? value : words,
        })),
  },
  'process-map': {
    empty: {
      heading: 'Show how the work really gets done',
      text: 'List the steps and who does them, and the diagram draws itself. The tool asks what happens when the answer is no.',
    },
    skillItem: 'a process map',
    full: 'This map is full. The limit is 60 steps. Split the process into two maps.',
    details: [],
    main: ['name'],
    short({ cells }, { steps }) {
      const [, who, next, ifNo] = cells;
      return [
        { part: 'who', words: who.words },
        {
          part: 'next',
          before: ifNo.isShown ? 'Yes:' : 'Next:',
          words:
            goes(steps, next.value) ||
            (ifNo.isShown && next.value ? next.words : ''),
        },
        {
          part: 'ifNo',
          before: 'No:',
          words: goes(steps, ifNo.value) || ifNo.words,
        },
      ];
    },
  },
};
