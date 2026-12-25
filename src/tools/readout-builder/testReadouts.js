import { createReadout, newFact } from './logic.js';

// "text | kind | goesTo | sponsor | team"
export const factsOf = (...lines) =>
  lines.map((line, index) => {
    const [text = '', kind = '', goesTo = 'both', sponsor = '', team = ''] =
      line.split('|').map((part) => part.trim());
    return newFact(`f${index + 1}`, { text, kind, goesTo, sponsor, team });
  });

// A Ready readout, with other parts if they are given.
export const readoutOf = (parts = {}) => ({
  ...createReadout('r1', 'then'),
  title: 'Online returns pilot',
  asOf: 'May 14, 2027',
  bottomLine: 'Online returns work in three of five stores',
  need: 'decision',
  needWhat: 'Decide whether we open in all five stores or in three',
  needBy: 'May 20',
  facts: factsOf(
    "Two of five stores can't scan the new labels | problem | both | Returns in two stores take a week longer to pay back | Test the scanner update in one store first",
    'Refunds in the other three stores take two days, down from nine | good | both | Fewer customers call about their money | Keep the new steps as they are',
  ),
  ...parts,
});
