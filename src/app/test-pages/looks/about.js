// What the comparison page says about each look. counts.json comes from
// scripts/count-screen.js.
export const about = {
  page: {
    idea: 'Your work is a document in one column. Your words are in a book typeface, and the site’s are small and plain.',
    givesUp:
      'Comparing rows down a column, and seeing your other logs while you work. It shows the fewest rows.',
    suits: 'Someone who writes one thing at a time, for other people to read.',
  },
  unfold: {
    idea: 'A compact list. The row you press opens where it is, and your logs are in one quiet sidebar.',
    givesUp:
      'Seeing every detail at once. In the risk log, the sign to watch for and the reason to keep a risk wait until you open its row, with “+1” beside the number. Rows below the open one move down.',
    suits: 'Someone with many logs who moves between them all day.',
  },
  side: {
    idea: 'The table fills the screen and is for reading. Everything about the chosen row is in a panel beside it.',
    givesUp:
      'Typing in the table, and seeing every detail at once. In the risk log, the sign to watch for and the next step are in the panel while it is open. Your eyes go from the row to the panel and back.',
    suits: 'Someone with 30 rows who scans first and changes things second.',
  },
};

export const measures = [
  ['controls', 'Things to press or fill in'],
  ['own', 'of those, with your own words'],
  ['site', 'of those, the site’s'],
  ['filledButtons', 'Filled buttons'],
  ['shapes', 'Filled or tinted shapes'],
  ['colors', 'Text colors'],
  ['styles', 'Text styles'],
  ['mostRepeated', 'Same button, most often'],
  ['emptyFields', 'Empty fields'],
  ['notNeeded', 'of those, not needed here'],
  ['ownShare', 'Screen with your words, in percent'],
  ['siteShare', 'Screen with the site’s words, in percent'],
];
