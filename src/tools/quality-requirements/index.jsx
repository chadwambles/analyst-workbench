import Button from '../../components/Button.jsx';
import FoundBox from '../../components/FoundBox.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { findingOf, isNeed } from './findings.js';
import styles from './index.module.css';
import { counts, nextStep, sheet } from './logic.js';
import { pageOf, pagePlain, pageText } from './page.js';
import skill from './SKILL.md?raw';
import { addWords, missingTopics, QUESTIONS, TOPICS } from './topics.js';

const { limit } = sheet.tables.topics;

// R8.
function GoThrough({ item: product, addRows }) {
  const missing = missingTopics(product);
  if (missing.length === 0) return null;
  const isFull = product.topics.length + missing.length > limit;
  return (
    <ResultBox
      heading="Go through the topics"
      actions={
        !isFull && (
          <Button
            variant="quiet"
            onClick={() =>
              addRows(
                'topics',
                missing.map((topic) => ({ topic })),
              )
            }
          >
            {addWords(missing)}
          </Button>
        )
      }
      note={
        isFull &&
        `There's no room for ${missing.length === 1 ? 'this topic' : 'these topics'}. A product can have ${limit}, so delete a few rows first.`
      }
    >
      <dl className={styles.topics}>
        {missing.map((id) => (
          <div key={id}>
            <dt>{TOPICS[id]}</dt>
            <dd>{QUESTIONS[id]}</dd>
          </div>
        ))}
      </dl>
    </ResultBox>
  );
}

// Above an empty table, and under one with rows. There it would push a row away from
// under the mouse, and the second press of a double click would add a topic.
const GoThroughFirst = (props) =>
  props.item.topics.length === 0 && <GoThrough {...props} />;
const GoThroughRest = (props) =>
  props.item.topics.length > 0 && <GoThrough {...props} />;

const linesOf = (finding) => {
  if (!finding) return [];
  return finding.id === 'hard'
    ? [`"${finding.word}" is very hard to reach.`]
    : ["There's no number in it."];
};

// R11.
function Found({ item: product }) {
  return (
    <FoundBox
      name="Needs with something found"
      nothing="Every need can be tested, and no number looks out of reach."
      note={
        'This check looks for certain words. It isn\'t AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Reason".'
      }
      rows={product.topics.map((row) => ({
        id: row.id,
        words: isNeed(row) ? row.need : '',
        lines: linesOf(findingOf(row)),
        keep: row.why,
      }))}
    />
  );
}

// R12.
function Page({ item: product, copy }) {
  const page = pageOf(product);
  if (!page) return null;
  const left = product.topics.filter(
    (row) => isNeed(row) && row.topic === '',
  ).length;
  return (
    <TextResult
      heading="The requirements"
      result={page}
      text={pageText(product)}
      what="requirements"
      copy={copy}
      note={
        left > 0 &&
        `${left === 1 ? '1 need has' : `${left} needs have`} no topic yet, so ${left === 1 ? "it isn't" : "they aren't"} shown here.`
      }
    >
      <Button
        variant="quiet"
        onClick={() => copy(pagePlain(product), 'requirements')}
      >
        Copy as plain text
      </Button>
    </TextResult>
  );
}

const isNo = ({ needed }) => needed === 'no';

const isAsked = (row) => !isNo(row);

const VIEW = {
  name: 'Quality requirements',
  titleLabel: 'Name of the product',
  csvName: 'quality-requirements.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What has nobody asked for yet?',
    text: "Write down how good your product has to be. Go through speed, uptime, security, privacy and six more topics. For each one, write what is needed, or why nothing is. The tool flags a need with no number, a number that's very hard to reach, and a topic nobody has looked at.",
  },
  skill: {
    text: skill,
    task: 'write quality requirements',
    item: 'the quality requirements',
  },
  nextStep,
  counts,
  layout: [
    { Show: GoThroughFirst },
    {
      table: 'topics',
      heading: 'The topics',
      hints: [
        'If a topic doesn\'t matter for this product, choose "No" and say why. That\'s a good answer.',
      ],
      pasteHint:
        'A list of topics, or cells copied from a spreadsheet, with the columns in this order: topic, is it needed?, what is needed, how to measure it, who asked for it, reason.',
      columns: {
        topic: { label: 'Topic', canEmpty: true, size: 'longer' },
        needed: { label: 'Is it needed?', canEmpty: true, size: 'short' },
        need: {
          label: 'What is needed',
          prompt: 'such as The page opens in 2 seconds',
          applies: isAsked,
        },
        measure: {
          label: 'How to measure it',
          prompt: 'such as A test every week',
          applies: isAsked,
          below: true,
        },
        who: {
          label: 'Who asked for it',
          prompt: 'such as Head librarian',
          applies: isAsked,
          below: true,
        },
        why: {
          label: 'Reason',
          prompt: (row) =>
            isNo(row) ? 'such as Only eight people use it' : 'optional',
          waits: true,
        },
      },
    },
    { Show: GoThroughRest },
    { Show: Found },
    { Show: Page },
  ],
};

export default function QualityRequirements(props) {
  return (
    <SheetTool
      toolId="quality-requirements"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
