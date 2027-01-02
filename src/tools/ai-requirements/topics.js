// R7 in specs/ai-requirements.md: the 13 topics, what each asks, and how it stands in a
// requirement. about: in the question at the bottom.
const LAW = ' In some places a law asks for this.';
export const TOPICS = [
  {
    id: 'wrong',
    name: 'It is wrong',
    asks: 'What does somebody see and do when the answer is wrong? How do they tell you, and who puts it right? What if another system acts on it?',
    about: 'What should happen when the AI is wrong?',
    front: 'When it is wrong',
  },
  {
    id: 'unsure',
    name: "It doesn't know",
    asks: "What does it say when the answer isn't in its material?",
    about: "What should happen when the AI doesn't know?",
    front: "When it doesn't know",
  },
  {
    id: 'slow',
    name: 'It is slow',
    asks: 'After how many seconds does what show?',
    about: 'What should happen when the AI is slow?',
    front: 'When it is slow',
  },
  {
    id: 'down',
    name: 'It is down',
    asks: 'How does the work go on without it?',
    about: 'What should happen when the AI is down?',
    front: 'When it is down',
  },
  {
    id: 'old',
    name: 'The material is old',
    asks: 'How old may it be, and how does somebody see that?',
    about: 'What should happen when its material is old?',
    front: 'When the material is old',
  },
  {
    id: 'other',
    name: 'Somebody asks for something else',
    asks: "What does it do with a question that it isn't for?",
    about: 'What should happen when somebody asks for something else?',
    front: 'When somebody asks for something else',
  },
  {
    id: 'trick',
    name: 'Somebody tries to trick it',
    asks: 'What can it reach or do at most when somebody tricks it, or when a text that it reads gives it an order?',
    about: 'What should happen when somebody tries to trick it?',
    front: 'When somebody tries to trick it',
  },
  {
    id: 'person',
    name: 'A person takes over',
    asks: 'Who can correct it, overrule it or switch it off? And when people use it directly, how do they reach a person?',
    about: 'Who can correct it, overrule it or switch it off?',
    isAlways: true,
  },
  {
    id: 'says',
    name: 'People see that it is AI',
    asks: `Where does it say so, and in which words?${LAW}`,
    about: 'Where do people see that it is AI?',
  },
  {
    id: 'kept',
    name: 'What is kept',
    asks: 'What is sent to the AI service, which questions and answers are kept, for how long, and who can read them?',
    about: 'What is kept, and for how long?',
  },
  {
    id: 'alone',
    name: 'What it may do without asking',
    asks: "Which actions, up to which amount or number? And what could it do that it doesn't need?",
    about: 'What may it do without asking?',
  },
  {
    id: 'good',
    name: 'How good it must be',
    asks: 'How often must it be right, on which questions, and what is the worst mistake? Does it work as well for everybody, such as in another language?',
    about: 'How good must it be?',
  },
  {
    id: 'after',
    name: 'After the launch',
    asks: 'Who looks at answers, how often, and when is it switched off? Who tests it again when the model changes?',
    about: 'What happens after the launch?',
  },
];
export const topicOf = (id) => TOPICS.find((one) => one.id === id);

export const nameOfTopic = ({ topic, name }) =>
  topicOf(topic)?.name ?? name.trim();
// What stands in front of the words of a requirement.
export const frontOf = (row) => topicOf(row.topic)?.front ?? nameOfTopic(row);
// The ids of the 13 that have no row.
export const missingTopics = ({ topics }) =>
  TOPICS.map(({ id }) => id).filter((id) =>
    topics.every(({ topic }) => topic !== id),
  );
// The words on the button that adds them.
export const addWords = (missing) =>
  missing.length === TOPICS.length
    ? `Add the ${TOPICS.length} topics`
    : `Add the ${missing.length} that ${missing.length === 1 ? 'is' : 'are'} missing`;
