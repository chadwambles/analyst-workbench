import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { newId } from '../../lib/ids.js';
import styles from './AiRequirements.module.css';
import { addTopics, hasRoom, sheet } from './logic.js';
import { addWords, missingTopics, topicOf } from './topics.js';

const { limit } = sheet.tables.topics;

// Adds the topics that aren't there yet, with the risks, and goes to the first new one.
function AddMissing({ item, changeAll, goTo }) {
  const missing = missingTopics(item);
  if (missing.length === 0) return null;
  if (!hasRoom(item))
    return (
      <p className={styles.hint}>
        There&apos;s no room for the {missing.length} topics that are missing. A
        feature can have {limit}, so delete a few first.
      </p>
    );
  function add() {
    const after = addTopics(item, newId);
    flushSync(() =>
      changeAll(
        () => after,
        `Added ${missing.length} ${missing.length === 1 ? 'topic' : 'topics'}.`,
      ),
    );
    const { id } = after.topics.find(({ topic }) => topic === missing[0]);
    goTo({ row: id, part: 'needed' });
  }
  return (
    <div className={styles.button}>
      <Button variant="quiet" once onClick={add}>
        {addWords(missing)}
      </Button>
    </div>
  );
}

// R7, while there are no topics.
export function GoThrough(props) {
  return (
    <ResultBox
      heading="The 13 topics"
      hint="Things that people forget. For each one, say what should happen, or why it doesn't matter here."
    >
      <AddMissing {...props} />
      <dl className={styles.topics}>
        {missingTopics(props.item).map((id) => {
          const { name, asks } = topicOf(id);
          return (
            <div key={id}>
              <dt>{name}</dt>
              <dd>{asks}</dd>
            </div>
          );
        })}
      </dl>
    </ResultBox>
  );
}

export function UnderTopics(props) {
  return (
    <div className={styles.under}>
      {props.item.topics.length > 0 && <AddMissing {...props} />}
      <p className={styles.hint}>
        Speed, safety and access of any system are in the quality requirements.
        This only asks what is special about AI.
      </p>
    </div>
  );
}
