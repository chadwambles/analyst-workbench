// R8 in specs/quality-requirements.md: the ten topics, and what to ask about each.
export const TOPICS = {
  speed: 'Speed',
  load: 'Load',
  uptime: 'Uptime',
  recovery: 'Recovery',
  security: 'Security',
  privacy: 'Privacy',
  access: 'Access for everyone',
  ease: 'Ease of use',
  devices: 'Devices',
  upkeep: 'Upkeep',
  other: 'Something else',
};

export const QUESTIONS = {
  speed: "How long can someone wait for a page before it's a problem?",
  load: 'How many people use it at the same time, on the busiest day?',
  uptime: 'How long can it be down in a month, and when must it never be down?',
  recovery:
    'When something breaks, how much work can you afford to lose, and how soon must it be working again?',
  security:
    'Who is allowed to see or change what, and what happens after too many wrong passwords?',
  privacy: 'Which personal details do you keep, and when do you delete them?',
  access:
    'Can people use it with a screen reader, with only a keyboard, or with large text?',
  ease: 'How quickly should someone new get the main thing done without help?',
  devices: 'Which phones, browsers and screen sizes does it have to work on?',
  upkeep:
    'How soon must a bug be fixed, and who does it after the project ends?',
  other: 'What does this product have to be good at?',
};

const TEN = Object.keys(TOPICS).filter((id) => id !== 'other');

const without = (rows) =>
  TEN.filter((id) => !rows.some(({ topic }) => topic === id));
// The ids of the topics that have no row.
export const missingTopics = ({ topics }) => without(topics);
// And of those where nobody chose if they are needed.
export const notLookedAt = ({ topics }) =>
  without(topics.filter(({ needed }) => needed !== ''));

// As it stands in a sentence.
export const inSentence = (id) =>
  id === 'other' ? 'this topic' : TOPICS[id].toLowerCase();

// "Speed: how long can someone wait for a page before it's a problem?"
export const askAbout = (id) => {
  const question = QUESTIONS[id];
  return id === 'other'
    ? question
    : `${TOPICS[id]}: ${question[0].toLowerCase()}${question.slice(1)}`;
};

// The words on the button that adds the topics that are missing.
export function addWords(missing) {
  if (missing.length === 1) return `Add ${inSentence(missing[0])}`;
  return missing.length === TEN.length
    ? `Add the ${TEN.length} topics`
    : `Add the other ${missing.length} topics`;
}
