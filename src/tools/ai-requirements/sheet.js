// What a feature holds, on the page and in files. logic.js adds what is asked about it.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { fullName, nameOf } from './owasp.js';
import { nameOfTopic, TOPICS } from './topics.js';

const text = (name, limit, more) => ({ name, limit, ...more });
const yesNo = { yes: 'Yes', no: 'No' };
const IF_APPLIES = { ...yesNo, unknown: "I don't know" };
const OWN = 'A topic of your own';

const TOPIC_PARTS = {
  topic: {
    name: 'topic',
    choices: {
      ...Object.fromEntries(TOPICS.map(({ id, name }) => [id, name])),
      own: OWN,
    },
  },
  name: text('name', 80),
  needed: { name: 'is it needed?', column: 'is it needed', choices: yesNo },
  what: text('what should happen?', 500, { column: 'what should happen' }),
  measure: text('how do you measure it?', 200, {
    column: 'how you measure it',
  }),
  test: text('how is the number tested?', 200, {
    column: 'how the number is tested',
  }),
  who: text('who', 120),
  why: text('why', 200),
};
const RISK_PARTS = {
  risk: text('risk', 20),
  applies: {
    name: 'does it apply?',
    column: 'is it needed',
    choices: IF_APPLIES,
  },
  what: text('what we do', 500, { column: 'what should happen' }),
  why: text('why', 200),
};

// In files a topic has its name, and a risk its code and name.
const IN_ONE = { column: 'topic or risk' };
const tablesFor = (risks) => ({
  topics: {
    item: 'topic',
    items: 'topics',
    limit: 40,
    parts: {
      ...TOPIC_PARTS,
      topic: text('topic', 80, IN_ONE),
      name: { ...TOPIC_PARTS.name, isOnlySaved: true },
    },
  },
  risks: {
    item: 'risk',
    items: 'risks',
    limit: 20,
    parts: { ...RISK_PARTS, risk: text('risk', 80, IN_ONE), ...risks },
  },
});
const named = (item) => ({
  ...item,
  topics: item.topics.map((row) => ({ ...row, topic: nameOfTopic(row) })),
  risks: item.risks.map((row) => ({ ...row, risk: fullName(row.risk) })),
});
const CODE = /^\s*(LLM\d+:\d{4})(?![\p{L}\p{N}])/iu;
// The item that was read, with its topics and risks as they are saved, or { problem }.
function settle(item) {
  const risks = [];
  for (const row of item.risks) {
    const code = CODE.exec(row.risk)?.[1].toUpperCase() ?? row.risk.trim();
    if (nameOf(code) === '')
      return {
        problem: `"${row.risk.trim()}" is in neither list of risks. Start it with a code such as LLM01:2026.`,
      };
    if (risks.some(({ risk }) => risk === code))
      return { problem: `${code} is in it more than once.` };
    risks.push({ ...row, risk: code });
  }
  const topics = item.topics.map((row) => {
    const known = TOPICS.find(({ name }) => isSameText(name, row.topic));
    return known
      ? { ...row, topic: known.id, name: '' }
      : { ...row, topic: 'own', name: row.topic.trim() };
  });
  const twice = TOPICS.find(
    ({ id }) => topics.filter(({ topic }) => topic === id).length > 1,
  );
  return twice
    ? { problem: `"${twice.name}" is in it more than once.` }
    : { ...item, topics, risks };
}

const OLD = /:2025$/;
export const shape = {
  key: 'features',
  item: 'feature',
  items: 'features',
  untitled: 'Untitled feature',
  ready: 'Ready to discuss',
  column: 'feature',
  rowKind: 'row kind',
  usual: 'topics',
  example: 'Answers about returns',
  fields: {
    does: text('what it does', 400),
    who: text('for whom', 200),
    material: text('where its material comes from', 400),
    owner: text('who owns it', 120),
  },
  tables: {
    topics: {
      item: 'topic',
      items: 'topics',
      limit: 40,
      parts: TOPIC_PARTS,
    },
    risks: { item: 'risk', items: 'risks', limit: 20, parts: RISK_PARTS },
  },
  about: ({ risks }) => {
    const old = risks.filter(({ risk }) => OLD.test(risk)).length;
    return old === 0
      ? ''
      : `${old} ${old === 1 ? 'risk is' : 'risks are'} from the OWASP list of 2025.`;
  },
  text: {
    tables: tablesFor({
      what: text('what we do, or why not', 500),
      why: { ...RISK_PARTS.why, isOnlySaved: true },
    }),
    // One column: what you do about it, or why it doesn't apply.
    forFiles: (item) => {
      const own = named(item);
      return {
        ...own,
        risks: own.risks.map((row) =>
          row.applies === 'no' && isFilled(row.why)
            ? { ...row, what: row.why }
            : row,
        ),
      };
    },
    settle: (item) => {
      const risks = item.risks.map((row) =>
        row.applies === 'no' ? { ...row, why: row.what, what: '' } : row,
      );
      const long = risks.find(({ why }) => why.length > RISK_PARTS.why.limit);
      return long
        ? {
            problem: `"Why" is ${long.why.length} characters for ${long.risk.trim()}. The limit is ${RISK_PARTS.why.limit}.`,
          }
        : settle({ ...item, risks });
    },
  },
  csv: { tables: tablesFor(), forFiles: named, settle },
};
