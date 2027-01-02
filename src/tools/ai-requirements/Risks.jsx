import ChecksTable from '../../components/ChecksTable.jsx';
import { newId } from '../../lib/ids.js';
import { inQuotes } from '../../lib/words.js';
import styles from './AiRequirements.module.css';
import { riskOf, sheet } from './logic.js';
import { isOlder, nameOf, OWASP, riskWith } from './owasp.js';
import { withRisk } from './risks.js';
import { topicOf } from './topics.js';

const { parts } = sheet.tables.risks;
const LIST = `${OWASP.name} ${OWASP.year}`;

function Risk({ row: { id, isFromTopic, what, why } }) {
  const question = riskWith(id)?.question;
  return (
    <span className={styles.risk}>
      <span className={styles.name}>
        {id} {nameOf(id)}
      </span>
      {question && <span className={styles.asks}>{question}</span>}
      {isFromTopic && (
        <span className={styles.from}>
          You answered this under {inQuotes(topicOf(riskWith(id).topic).name)}.
          {`${what}${why}`.trim() !== '' &&
            ' That answer counts, not this one.'}
        </span>
      )}
    </span>
  );
}

const FIXED = {
  heading: 'Risk',
  name: ({ id }) => `${id} ${nameOf(id)}`,
  Show: Risk,
  isDone: ({ isFromTopic, applies, what, why }) =>
    isFromTopic ||
    applies === 'unknown' ||
    (applies === 'yes' && what.trim() !== '') ||
    (applies === 'no' && why.trim() !== ''),
  details: ({ isFromTopic, applies, what, why }) =>
    isFromTopic
      ? ''
      : [parts.applies.choices[applies], applies === 'no' ? why : what]
          .filter((words) => words?.trim())
          .join(', ') || 'Does it apply?',
};
const COLUMNS = [
  {
    part: 'applies',
    label: 'Does it apply?',
    size: 'kind',
    options: [['', 'Choose'], ...Object.entries(parts.applies.choices)],
    applies: ({ isFromTopic }) => !isFromTopic,
  },
  {
    part: 'what',
    label: 'What we do, or why not',
    limit: parts.what.limit,
    applies: ({ isFromTopic, applies }) =>
      !isFromTopic && ['yes', 'no'].includes(applies),
    instead: {
      when: ({ applies }) => applies === 'no',
      column: {
        part: 'why',
        label: 'Why not',
        prompt: 'such as: it can only read the policy',
        limit: parts.why.limit,
      },
    },
  },
];
const Link = ({ to, children }) => (
  <a href={to} target="_blank" rel="noreferrer">
    {children}
  </a>
);
// The credit as it is written, with two parts of it as links.
function Credit() {
  const [before, rest] = OWASP.credit.split(LIST);
  const [middle, after] = rest.split('CC BY-SA 4.0');
  return (
    <p className={styles.hint}>
      {before}
      <Link to={OWASP.address}>{LIST}</Link>
      {middle}
      <Link to={OWASP.license}>CC BY-SA 4.0</Link>
      {after}
    </p>
  );
}

// R9.
export default function Risks({ item, change }) {
  const checkOf = (code) => {
    const row = item.risks.find(({ risk }) => risk === code);
    const { applies = '', what = '', why = '' } = row ?? {};
    const { isFromTopic } = riskOf(item, { risk: code, applies, what });
    return { id: code, applies, what, why, isFromTopic };
  };
  const older = item.risks.map(({ risk }) => risk).filter(isOlder);
  const table = (name, codes) => (
    <ChecksTable
      name={name}
      item="risk"
      checks={codes.map(checkOf)}
      columns={COLUMNS}
      fixed={FIXED}
      onChange={(code, part, value) => {
        const id = newId();
        change((own) => withRisk(own, code, part, value, id));
      }}
    />
  );
  const isAlone = item.topics.some(
    ({ topic, needed }) => topic === 'alone' && needed === 'yes',
  );
  return (
    <div className={styles.risks}>
      <p className={styles.hint}>From the {LIST}.</p>
      {table(
        'Known risks',
        OWASP.risks.map(({ code }) => code),
      )}
      {older.length > 0 && (
        <>
          <h3 className={styles.title}>From the list of 2025</h3>
          {table('From the list of 2025', older)}
        </>
      )}
      {isAlone && (
        <p className={styles.read}>
          This feature does things by itself. OWASP has a second list for that,
          the Top 10 for Agentic Applications 2026. Go through it with whoever
          builds this.
        </p>
      )}
      <Credit />
    </div>
  );
}
