import { useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import Notice from '../../components/Notice.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import styles from './AiTestSet.module.css';
import { dayInWords, today } from './days.js';
import { closeSome, isHidden, openClosed } from './logic.js';
import { closedLine, notClosedLine, usedLine } from './says.js';

const questionsIn = (number) =>
  `${number} ${number === 1 ? 'question' : 'questions'}`;

// R9
export default function Closed({ item, changeAll, goTo }) {
  const [asks, setAsks] = useState(false);
  const hidden = item.questions.filter(isHidden).length;
  const closed = ({ questions }) =>
    questions.filter((one) => one.closed === 'yes').length;
  const more = closed(closeSome(item)) - closed(item);
  const back = (press) =>
    flushSync(() => setAsks(false)) ??
    document.querySelector(`[data-press="${press}"]`)?.focus();
  return (
    <ResultBox heading="Closed questions" place="closed">
      <div className={styles.read}>
        <p>{closedLine(item, dayInWords)}</p>
        {hidden > 0 && notClosedLine(item) && <p>{notClosedLine(item)}</p>}
        {usedLine(item) && <p>{usedLine(item)}</p>}
        <p className={styles.hint}>
          This is a habit, not a lock. What is under &quot;Export&quot; has the
          closed questions too, because that is your own work.
        </p>
      </div>
      {asks ? (
        <Notice
          isQuestion
          takeFocus
          message="From now on they can't show any more how a later version does on something new. Are you done changing things?"
        >
          <Button
            variant="quiet"
            once
            onClick={() => {
              flushSync(() => {
                changeAll(
                  (own) => openClosed(own, today()),
                  `Opened ${questionsIn(hidden)}.`,
                  'closed',
                );
                setAsks(false);
              });
              goTo({ place: 'closed' });
            }}
          >
            Open them
          </Button>
          <Button variant="quiet" onClick={() => back('open-closed')}>
            Cancel
          </Button>
        </Notice>
      ) : (
        (more > 0 || hidden > 0) && (
          <div className={styles.buttons}>
            {more > 0 && (
              <Button
                variant="quiet"
                once
                onClick={() => {
                  flushSync(() =>
                    changeAll(
                      closeSome,
                      `Closed ${questionsIn(more)}.`,
                      'closed',
                    ),
                  );
                  goTo({ place: 'closed' });
                }}
              >
                Close some for me
              </Button>
            )}
            {hidden > 0 && (
              <Button
                variant="quiet"
                data-press="open-closed"
                onClick={() => setAsks(true)}
              >
                Open the closed questions
              </Button>
            )}
          </div>
        )
      )}
    </ResultBox>
  );
}
