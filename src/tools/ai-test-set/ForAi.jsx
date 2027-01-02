import { useState } from 'react';
import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import styles from './AiTestSet.module.css';
import { questionsCsv, questionsJsonl, questionsText } from './files.js';
import { isHidden, isInCopy } from './logic.js';

// R12: the questions for the visitor's own AI.
export default function ForAi({ item, copy, download }) {
  const [ticked, setTicked] = useState(false);
  const hasHidden = item.questions.some(isHidden);
  // A question that is closed later needs a new choice.
  if (ticked && !hasHidden) setTicked(false);
  const withClosed = ticked && hasHidden;
  const isEmpty = !withClosed && !item.questions.some(isInCopy);
  const options = { withClosed };
  return (
    <ResultBox
      heading="The questions for your AI"
      place="for-ai"
      hint={
        isEmpty
          ? 'Every question is closed, so there is nothing to copy yet.'
          : undefined
      }
    >
      {hasHidden && (
        <div>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={ticked}
              onChange={({ target }) => setTicked(target.checked)}
            />
            <span>With the closed ones</span>
          </label>
          {ticked && (
            <p className={styles.hint}>
              Don&apos;t use these to improve the AI.
            </p>
          )}
        </div>
      )}
      <ul className={styles.files}>
        <li>
          <Button
            variant="quiet"
            disabled={isEmpty}
            onClick={() => copy(questionsText(item, options), 'text')}
          >
            Copy the questions
          </Button>
          <p className={styles.hint}>
            The number and the question. An AI that sees the expected answer
            isn&apos;t tested.
          </p>
          <p className={styles.hint}>
            Ask each question in a new chat, and each try too. In one long chat,
            the AI sees the other questions and its own answers. Turn memory
            off, or use a temporary chat, because memory can carry things over.
          </p>
          <p className={styles.hint}>
            Use the same model, settings, instructions and material each time,
            as in real use.
          </p>
        </li>
        <li>
          <Button
            variant="quiet"
            disabled={isEmpty}
            onClick={() =>
              download(
                'questions.jsonl',
                questionsJsonl(item, options),
                'application/jsonl',
              )
            }
          >
            Download JSON Lines
          </Button>
          <p className={styles.hint}>
            For a program that runs tests. Give your AI only &quot;input&quot;.
            You may have to tell the program that the good answer is
            &quot;must_have&quot;.
          </p>
        </li>
        <li>
          <Button
            variant="quiet"
            disabled={isEmpty}
            onClick={() =>
              download('questions.csv', questionsCsv(item, options), 'text/csv')
            }
          >
            Download the questions as CSV
          </Button>
          <p className={styles.hint}>
            For a spreadsheet. Give your AI only the column &quot;input&quot;. A
            question that starts with =, +, - or @ has an apostrophe in front,
            so for a program use JSON Lines.
          </p>
        </li>
      </ul>
    </ResultBox>
  );
}
