// What a feature holds, on the page and in files. logic.js adds what is asked about it.
import { addSeveral } from '../../lib/sheet/in.js';
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { fullName, nameOf } from './owasp.js';
import { withOneText } from './risks.js';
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
  // As long as the one above, because another answer moves the text.
  why: text('why', 500),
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
// A listed topic is there once. A second one keeps its words as a topic of its own.
const asTopics = (rows, isNew = () => true) => {
  const taken = new Set(
    rows.filter((row) => !isNew(row)).map(({ topic }) => topic),
  );
  return rows.map((row) => {
    if (!isNew(row)) return row;
    const known = TOPICS.find(({ name }) => isSameText(name, row.topic));
    if (!known || taken.has(known.id))
      return { ...row, topic: 'own', name: row.topic.trim() };
    taken.add(known.id);
    return { ...row, topic: known.id, name: '' };
  });
};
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
    if (isFilled(row.what) && isFilled(row.why))
      return {
        problem: `${code} has a text under "What should happen" and under "Why". Put it in one of them.`,
      };
    risks.push(withOneText({ ...row, risk: code }));
  }
  return { ...item, topics: asTopics(item.topics), risks };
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
  about: ({ topics, risks }) => {
    const old = risks.filter(({ risk }) => OLD.test(risk)).length;
    const twice = topics.filter(
      (row) =>
        row.topic === 'own' &&
        isFilled(row.name) &&
        topics.some(
          (one) => isSameText(nameOfTopic(one), row.name) && one !== row,
        ),
    );
    return [
      ...new Set(
        twice.map(
          ({ name }) =>
            `"${name}" is there more than once. The one after the first becomes a topic of your own.`,
        ),
      ),
      old > 0 &&
        `${old} ${old === 1 ? 'risk is' : 'risks are'} from the OWASP list of 2025.`,
    ]
      .filter(Boolean)
      .join(' ');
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
          row.applies === 'no' ? { ...row, what: row.why } : row,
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

// For "Add several at once", where a topic has its name.
export function addPastedTopics(item, table, text, makeId) {
  const given = {
    ...shape,
    tables: shape.csv.tables,
    partsToPaste: () =>
      Object.keys(TOPIC_PARTS).filter((part) => part !== 'name'),
  };
  const result = addSeveral(given, item, table, text, makeId);
  if (result.problem) return result;
  const topics = asTopics(result.item.topics, ({ id }) =>
    result.ids.includes(id),
  );
  return { ...result, item: { ...result.item, topics } };
}
