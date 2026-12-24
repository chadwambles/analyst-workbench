// The two versions of a readout. Rules R6, R7 and R10 in
// specs/readout-builder.md.

export const READERS = ['sponsor', 'team'];

export const isFilled = (text) => text.trim() !== '';

const oneLine = (text) => text.trim().replace(/\s*[\r\n]+\s*/g, ' ');

// A sentence, with a period unless it already ends in one of these.
function sentence(text) {
  const words = oneLine(text);
  return !words || /[.?!\u2026]$/.test(words) ? words : `${words}.`;
}

// Whether the sponsor or the team gets this fact.
export const gets = (fact, reader) =>
  fact.goesTo === 'both' || fact.goesTo === reader;

const HEADINGS = {
  problem: 'Problems',
  good: 'Going well',
  know: 'Worth knowing',
  '': 'No kind yet',
};
const OTHER = 'Other facts';

// "by 20 May", from "20 May", "By 20 May" or "20 May.".
function deadline(text) {
  const words = oneLine(text)
    .replace(/^by(\s+|$)/i, '')
    .replace(/\s*\.$/, '');
  return words ? ` by ${words}` : '';
}

const NEED_LEADS = {
  sponsor: { decision: 'Decision needed', help: 'Help needed' },
  team: {
    decision: 'We asked the sponsor for a decision',
    help: 'We asked the sponsor for help',
  },
};
const NOTHING_NEEDED = 'Nothing needed from you right now.';

// What is needed, as { lead, words }, or null when this version says nothing
// about it. lead without words is a line that still misses them, unless it is
// whole.
function needOf({ need, needWhat, needBy }, reader) {
  if (need === 'nothing') {
    return reader === 'sponsor' ? { lead: NOTHING_NEEDED, whole: true } : null;
  }
  if (!need) {
    return reader === 'sponsor' ? { lead: 'What is needed from you' } : null;
  }
  return {
    lead: `${NEED_LEADS[reader][need]}${deadline(needBy)}`,
    words: sentence(needWhat),
  };
}

// One version, for the screen and for copying. reader: sponsor or team.
// groups: [{ kind, heading, points: [{ id, parts: [{ name, words }] }] }], with
// the parts in the order to read them. Words that are missing are empty.
export function versionOf(readout, reader) {
  const facts = readout.facts.filter((fact) => gets(fact, reader));
  const pointOf = (fact) => {
    const parts = [
      { name: 'Fact', words: sentence(fact.text) },
      { name: 'What it means for you', words: sentence(fact[reader]) },
    ];
    return {
      id: fact.id,
      parts: reader === 'sponsor' ? parts.toReversed() : parts,
    };
  };
  return {
    title: readout.title,
    asOf: oneLine(readout.asOf),
    bottomLine: sentence(readout.bottomLine),
    need: needOf(readout, reader),
    groups: Object.entries(HEADINGS)
      .map(([kind, heading]) => ({
        kind,
        heading,
        points: facts.filter((fact) => fact.kind === kind).map(pointOf),
      }))
      .filter(({ points }) => points.length > 0),
  };
}

// A fact without words is not copied.
const copiedFacts = ({ facts }, reader) =>
  facts.filter((fact) => gets(fact, reader) && isFilled(fact.text)).length;

// R7. Whether a version has a fact with words in it.
export const canCopy = (readout, reader) => copiedFacts(readout, reader) > 0;

// The text to copy. Only what is there, without the tool's own words for what is
// missing. untitled: the title of a readout that has no name yet.
export function versionText(readout, reader, untitled) {
  const { title, asOf, bottomLine, need, groups } = versionOf(readout, reader);
  const needLine = need?.whole
    ? need.lead
    : need?.words && `${need.lead}: ${need.words}`;
  const blocks = [
    [title === untitled ? '' : title, asOf && `As of ${asOf}`],
    [bottomLine && `Bottom line: ${bottomLine}`],
    [reader === 'sponsor' && needLine],
    ...groups.map(({ kind, heading, points }) => {
      const lines = points
        .filter(({ parts }) => parts.find(({ name }) => name === 'Fact').words)
        .map(
          ({ parts }) =>
            `- ${parts
              .map(({ words }) => words)
              .filter(Boolean)
              .join(' ')}`,
        );
      return lines.length > 0 ? [kind ? heading : OTHER, ...lines] : [];
    }),
    [reader === 'team' && needLine],
  ];
  return blocks
    .map((lines) => lines.filter(Boolean).join('\n'))
    .filter(Boolean)
    .join('\n\n');
}

// R10. The words in the copied text, or 0 when it can't be copied. The "-" in
// front of each fact is not a word.
export function countWords(readout, reader, untitled) {
  if (!canCopy(readout, reader)) return 0;
  const words = versionText(readout, reader, untitled).split(/\s+/);
  return words.length - copiedFacts(readout, reader);
}
