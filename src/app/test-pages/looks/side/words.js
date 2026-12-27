import { END, NEXT } from '../../../../tools/process-map/flow.js';

// What this look needs to know of each tool beside ../tools.js. The words are the
// tools' own.
const SHORT = 80;

const numberOf = ({ value, words }) =>
  value === NEXT || value === END ? words : (words.match(/^\d+/)?.[0] ?? '');

const plain = (part, width) => ({ id: part, part, width });

export const VIEWS = {
  'risk-log': {
    agentItem: 'a risk log',
    // The column that stays when there is room for one.
    main: 'event',
    empty: {
      heading: 'What could go wrong?',
      text: 'For each risk, write the cause, what could happen, and what that would lead to. The tool points out worries too vague to act on, high risks with no next step, and things that have already happened.',
    },
    // The columns of the table. One without a width shares what is left.
    columns: (rows, isWhole) => {
      const hasKept = rows.some(({ cells }) =>
        cells.some(({ part, value }) => part === 'keep' && value.trim()),
      );
      return [
        plain('cause'),
        plain('event'),
        plain('effect'),
        plain('chance', SHORT),
        plain('impact', SHORT),
        ...(isWhole ? [plain('trigger', 180)] : []),
        plain('owner', 112),
        ...(isWhole ? [plain('next', 180)] : []),
        ...(isWhole && hasKept ? [plain('keep', 160)] : []),
      ];
    },
    // A row on a phone: what it is, and a line about it.
    inShort: (cellOf) => ({
      head: 'event',
      line: ['chance', 'impact', 'owner']
        .map((part) => cellOf(part).words.trim())
        .filter(Boolean)
        .join(', '),
    }),
  },
  'vendor-scorecard': {
    agentItem: 'a vendor scorecard',
    main: 'need',
    empty: {
      heading: 'Which one should you buy?',
      text: 'List what you need and how much it matters. Then score two to four products, with proof for each score. The tool adds up the points, and flags a score without proof, a product that misses a must-have, and totals that are too close to call.',
    },
    columns: (rows, isWhole, columns) => [
      plain('need', '27%'),
      plain('weight', 104),
      ...columns
        .filter(({ part }) => part.startsWith('score'))
        .map(({ part, product }) => ({
          id: part,
          part: part.replace('score', 'proof'),
          score: part,
          label: product,
        })),
    ],
    inShort: (cellOf, columns) => ({
      head: 'need',
      line: cellOf('weight').words,
      more: columns
        .filter(({ part }) => part.startsWith('score') && cellOf(part).value)
        .map(({ part, product }) => `${product} ${cellOf(part).value}`)
        .join('    '),
    }),
  },
  'process-map': {
    agentItem: 'a process map',
    main: 'name',
    hasDiagram: true,
    empty: {
      heading: 'Show how the work really gets done',
      text: 'List the steps and who does them, and the diagram draws itself. The tool asks what happens when the answer is no.',
    },
    columns: () => [
      plain('name'),
      plain('who', 116),
      { ...plain('next', 116), toWords: numberOf },
      { ...plain('ifNo', 104), toWords: numberOf },
    ],
    inShort: (cellOf) => {
      const [next, ifNo] = [cellOf('next'), cellOf('ifNo')].map(numberOf);
      const line = ifNo
        ? [next && `Yes: ${next}`, `No: ${ifNo}`].filter(Boolean).join('    ')
        : cellOf('next').value !== NEXT && next
          ? `Next: ${next}`
          : '';
      return { head: 'name', line: cellOf('who').words, more: line };
    },
  },
};

export const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
