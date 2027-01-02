// The rules from specs/ai-requirements.md. topics.js has the 13 topics, owasp.js the known
// risks, findings.js says what is wrong with an answer, and requirements.js writes the list.
// src/lib/sheet/ holds, saves, exports and imports the features.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { addRows, isFilled, newRow } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { findingsIn, namesNobody, WORDS } from './findings.js';
import { fullName, OWASP, riskWith } from './owasp.js';
import { requirementsOf } from './requirements.js';
import { riskOf } from './risks.js';
import { shape } from './sheet.js';
import { addWords, missingTopics, nameOfTopic, topicOf } from './topics.js';

export { riskOf } from './risks.js';

export const STATUS = {
  describe: 'Describe the feature',
  add: 'Add the topics',
  look: 'Look at every topic',
  why: "Say why it isn't needed",
  say: 'Say what should happen',
  name: 'Name who takes over',
  found: 'Look at what was found',
  risks: 'Go through the risks',
  ready: 'Ready to discuss',
};

// The page asks for the same ones many times at each key.
const known = new WeakMap();
// R8. Somebody always has to take over, so no reason closes that one.
export const canBeKept = (item, { id, topic }) =>
  findingsOf(item).some(
    ({ row, nr }) => row === id && !(nr === 4 && topic === 'person'),
  );
export function findingsOf(item) {
  if (!known.has(item.topics)) known.set(item.topics, findingsIn(item));
  return known.get(item.topics);
}

// R7. The topics that aren't there yet, and the risks of the newest list.
export function addTopics(item, newId) {
  const risks = OWASP.risks.filter(({ code }) =>
    item.risks.every(({ risk }) => risk !== code),
  );
  return addRows(
    addRows(
      item,
      'topics',
      missingTopics(item).map((topic) =>
        newRow(shape, 'topics', newId(), { topic }),
      ),
    ),
    'risks',
    risks.map(({ code }) => newRow(shape, 'risks', newId(), { risk: code })),
  );
}

// Whether all that are missing fit in.
export const hasRoom = (item) =>
  item.topics.length + missingTopics(item).length <= shape.tables.topics.limit;

// R1 and R3
const NOT_HERE = 'If it doesn\'t matter here, choose "No" and say why.';
const goToTopic = 'Go to that topic';
const inTopic = (status, part, when, ask, more) => ({
  status,
  table: 'topics',
  part,
  when,
  ask,
  action: goToTopic,
  ...more,
});
const isAlways = ({ topic }) => topicOf(topic)?.isAlways === true;
const isNamed = (row) => row.topic !== 'own' || isFilled(row.name);
const aboutOf = (row) =>
  topicOf(row.topic)?.about ??
  (isNamed(row)
    ? `What should happen with ${inQuotes(row.name)}?`
    : 'What should happen with this topic?');
const firstFound = (row, _, rows) =>
  findingsOf({ topics: rows }).find(
    (found) => found.row === row.id && !found.isKept,
  );
const ABOUT_FOUND = {
  1: ({ what }, { words }) => `${inQuotes(what)} has no number. ${words}`,
  2: () =>
    '"People will notice" counts on the user. What does the feature do to help them see it?',
  3: () => 'Every AI is wrong sometimes. How often may it be?',
  4: () => 'Who looks after this? Name a team or a role.',
  5: () =>
    'This does things without a limit. Up to which amount, and how many a day?',
  6: () => 'How will you find out if it gets to this number?',
};
const PART_OF = { 4: 'who', 6: 'test' };

// The first risk that still has to be looked at: { code, isSaid }, isSaid when it applies and
// nothing is written. A risk of an older list isn't asked about.
export function openRisk(item) {
  for (const { code } of OWASP.risks) {
    const row = item.risks.find(({ risk }) => risk === code);
    const { applies, what } = riskOf(
      item,
      row ?? { risk: code, applies: '', what: '' },
    );
    if (applies === '') return { code, part: 'applies' };
    if (applies === 'yes' && !isFilled(what)) return { code, part: 'what' };
    if (applies === 'no' && !isFilled(row.why)) return { code, part: 'why' };
  }
  return null;
}
// "8 of the 10 known risks are left. Next: ..."
function aboutNextRisk(item) {
  const left = OWASP.risks.filter(({ code }) => {
    const row = item.risks.find(({ risk }) => risk === code);
    return (
      riskOf(item, row ?? { risk: code, applies: '', what: '' }).applies === ''
    );
  });
  return `${left.length} of the ${OWASP.risks.length} known risks ${left.length === 1 ? 'is' : 'are'} left. ${left[0].question}`;
}
const ABOUT_RISK = {
  what: 'You said that this risk applies. What do you do about it?',
  why: "Why doesn't this risk apply?",
};

const isNeeded = ({ needed }) => needed === 'yes';
const rules = fromGaps(
  [
    {
      status: STATUS.describe,
      when: ({ does, who }) => !isFilled(does) || !isFilled(who),
      ask: 'What does the AI do, and for whom?',
      action: 'Go to "What it does"',
      goTo: { part: 'does' },
    },
    {
      status: STATUS.add,
      when: ({ topics }) => topics.length === 0,
      ask: "Go through 13 things that people forget with AI. For each one, say what should happen, or why it doesn't matter.",
      action: (item) => addWords(missingTopics(item)),
      goTo: (item) => ({ press: addWords(missingTopics(item)) }),
    },
    inTopic(
      STATUS.look,
      (row) => (isNamed(row) ? 'needed' : 'name'),
      (row) =>
        row.needed === '' || !isNamed(row) || (isAlways(row) && !isNeeded(row)),
      (row, number) => {
        if (!isNamed(row))
          return `Topic ${number} has no name. What is it about?`;
        return isAlways(row)
          ? `${aboutOf(row)} Every feature needs this one.`
          : `${aboutOf(row)} ${NOT_HERE}`;
      },
    ),
    inTopic(
      STATUS.why,
      'why',
      ({ needed, why }) => needed === 'no' && !isFilled(why),
      (row) =>
        `Why doesn't ${inQuotes(nameOfTopic(row))} matter here? Someone will ask.`,
    ),
    inTopic(
      STATUS.say,
      'what',
      (row) => isNeeded(row) && !isFilled(row.what),
      aboutOf,
    ),
    {
      status: STATUS.name,
      when: ({ topics }) => !topics.some(isAlways),
      ask: (item) =>
        hasRoom(item)
          ? 'Who can step in when it goes wrong? Every feature needs the topic "A person takes over".'
          : `Every feature needs the topic "A person takes over", and there is no room for it. Delete a few topics first.`,
      action: (item) =>
        hasRoom(item) ? addWords(missingTopics(item)) : 'Go to the last topic',
      goTo: (item) =>
        hasRoom(item)
          ? { press: addWords(missingTopics(item)) }
          : { row: item.topics.at(-1).id, part: 'name' },
    },
    inTopic(
      STATUS.name,
      'who',
      (row) => isAlways(row) && namesNobody(row.who),
      'Who can step in when it goes wrong? Name a team or a role.',
      { action: 'Go to "A person takes over"' },
    ),
    inTopic(
      STATUS.found,
      (row, _, { topics }) => PART_OF[firstFound(row, _, topics).nr] ?? 'what',
      (row, index, rows) => firstFound(row, index, rows),
      (row, _, { topics }) => {
        const found = firstFound(row, _, topics);
        return ABOUT_FOUND[found.nr](row, found);
      },
    ),
    {
      status: STATUS.risks,
      when: openRisk,
      ask: (item) => ABOUT_RISK[openRisk(item).part] ?? aboutNextRisk(item),
      action: (item) =>
        openRisk(item).part === 'applies'
          ? 'Go to "Known risks"'
          : 'Go to that risk',
      goTo: (item) => {
        const { code, part } = openRisk(item);
        return { within: 'risks', row: code, part };
      },
    },
  ],
  { rowNames: { topics: 'topic' }, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4
export const counts = (item) => [
  countOf('requirements', requirementsOf(item).length, 'requirement'),
  countOf(
    'toAnswer',
    item.topics.filter(({ needed }) => needed === '').length,
    'to answer',
    'to answer',
  ),
  countOf(
    'toLookAt',
    findingsOf(item).filter(({ isKept }) => !isKept).length,
    'to look at',
    'to look at',
  ),
];

// A file has the words of a topic and a risk where the rules need their ids.
const numberOf = (_, row, item) =>
  requirementsOf(item).find(({ source }) => source === row.id)?.number ?? '';
export const sheet = {
  ...shape,
  status: rules.status,
  csv: {
    ...shape.csv,
    worked: {
      rows: {
        topics: {
          number: numberOf,
          found: (_, { id }, item) =>
            findingsOf(item)
              .filter(({ row, isKept }) => row === id && !isKept)
              .map(({ words }) => words)
              .join(' '),
        },
        risks: { number: numberOf },
      },
    },
  },
};
export { fullName, riskWith, WORDS };
