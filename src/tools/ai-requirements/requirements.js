// The numbered requirements, as text and as the files that two other tools import: R10 in
// specs/ai-requirements.md. The words are the visitor's own.
import { toCsv } from '../../lib/export.js';
import { isFilled } from '../../lib/sheet/work.js';
import { tidy } from '../../lib/words.js';
import { namesNobody } from './findings.js';
import { fullName, OWASP, riskWith } from './owasp.js';
import { riskOf } from './risks.js';
import { frontOf, nameOfTopic, topicOf } from './topics.js';

// In the order of the page, with those of an older list behind them.
const placeOf = ({ risk }) => {
  const at = OWASP.risks.findIndex(({ code }) => code === risk);
  return at === -1 ? OWASP.risks.length : at;
};
const risksOf = ({ risks }) =>
  risks.toSorted((one, two) => placeOf(one) - placeOf(two));

// "A test each month" to "Measured by: a test each month."
const ended = (text) =>
  /[.!?\u2026]["'\u2019\u201D)]?$/.test(text) ? text : `${text}.`;
const said = (front, text) =>
  isFilled(text) ? ` ${front}: ${ended(tidy(text))}` : '';

// [{ number, text, source }]
export function requirementsOf(item) {
  const topics = item.topics
    .filter(({ needed, what }) => needed === 'yes' && isFilled(what))
    .map((row) => {
      const front = tidy(frontOf(row));
      return {
        source: row.id,
        text: `${front === '' ? '' : `${front}: `}${ended(tidy(row.what))}${said('Measured by', row.measure)}${said('How the number is tested', row.test)}${said('Who', row.who)}`,
      };
    });
  const risks = risksOf(item).flatMap((row) => {
    const { applies, what, isFromTopic } = riskOf(item, row);
    return applies === 'yes' && !isFromTopic && isFilled(what)
      ? [
          {
            source: row.id,
            text: `${fullName(row.risk)}: ${ended(tidy(what))}`,
          },
        ]
      : [];
  });
  return [...topics, ...risks].map((one, index) => ({
    number: `AI-${index + 1}`,
    ...one,
  }));
}

// A topic without an answer, or with nobody to take over.
const openTopicsOf = ({ topics }) =>
  topics.flatMap((row) => {
    const { topic, needed, what, who } = row;
    if (needed === 'no') return [];
    const name = tidy(nameOfTopic(row)) || 'A topic without a name';
    if (!isFilled(what)) {
      const asks = topicOf(topic)?.asks;
      return [`${name}: nothing is written down yet.${asks ? ` ${asks}` : ''}`];
    }
    return topic === 'person' && namesNobody(who)
      ? [`${name}: nobody is named yet. Which team or role?`]
      : [];
  });
const openRisksOf = (item) =>
  risksOf(item).flatMap((row) => {
    const { applies, what, isFromTopic } = riskOf(item, row);
    if (isFromTopic) return [];
    if (applies === 'yes' && !isFilled(what))
      return [
        `${fullName(row.risk)} applies, and nothing is written down yet.`,
      ];
    if (applies !== 'unknown') return [];
    const question = riskWith(row.risk)?.question;
    return [
      `${fullName(row.risk)}: nobody knows yet if it applies.${question ? ` ${question}` : ''}`,
    ];
  });

export const openQuestionsOf = (item) => [
  ...openTopicsOf(item),
  ...openRisksOf(item),
];

const FEATURE = {
  does: 'What it does',
  who: 'For whom',
  material: 'Where its material comes from',
  owner: 'Who owns it',
};

export function requirementsText(item) {
  const open = openQuestionsOf(item);
  return [
    item.title,
    Object.entries(FEATURE)
      .filter(([part]) => isFilled(item[part]))
      .map(([part, name]) => `${name}: ${ended(tidy(item[part]))}`)
      .join('\n'),
    requirementsOf(item)
      .map(({ number, text }) => `${number}. ${text}`)
      .join('\n'),
    open.length > 0 &&
      `Open questions:\n${open.map((text) => `- ${text}`).join('\n')}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

// A text in parts that fit, cut between words. A word that is longer than a part is cut too.
function partsOf(text, limit) {
  const parts = [];
  let rest = text;
  while (rest.length > limit) {
    const space = rest.lastIndexOf(' ', limit);
    let at = space > 0 ? space : limit;
    // Half an emoji is no sign.
    if (space <= 0 && /[\uD800-\uDBFF]/.test(rest[at - 1])) at -= 1;
    parts.push(rest.slice(0, at));
    rest = rest.slice(at).trimStart();
  }
  return [...parts, rest];
}
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const inParts = (item, limit) =>
  requirementsOf(item).flatMap(({ number, text }) => {
    const parts = partsOf(text, limit);
    return parts.length === 1
      ? [{ reference: number, text }]
      : parts.map((part, index) => ({
          reference: `${number}${LETTERS[index]}`,
          text: part,
        }));
  });

const column = (key, label = key) => ({ key, label, isReference: true });
const CHECKER_LIMIT = 500;
export const checkerCsv = (item) =>
  toCsv(
    [
      column('title', 'list'),
      column('text', 'requirement'),
      column('reference'),
    ],
    inParts(item, CHECKER_LIMIT).map((one) => ({ ...one, title: item.title })),
  );
const MATRIX_LIMIT = 240;
export const matrixCsv = (item) =>
  toCsv(
    [
      column('title', 'matrix'),
      { key: 'kind', label: 'kind' },
      column('reference'),
      column('text'),
    ],
    inParts(item, MATRIX_LIMIT).map((one) => ({
      ...one,
      title: item.title,
      kind: 'requirement',
    })),
  );
