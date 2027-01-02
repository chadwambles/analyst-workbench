import ResultBox from '../../components/ResultBox.jsx';
import styles from './AiFit.module.css';
import { askOf, isNew, listsOf, NOTHING } from './weigh.js';

const LISTS = [
  ['forAi', 'Speaks for AI'],
  ['forOther', 'Speaks for a rule or a person'],
  ['unknown', 'Not known yet'],
];

// R8 and R9: the three lists, side by side and all with the same look. No list has a number,
// because that would be read as a score.
export default function Weigh({ item }) {
  const lists = listsOf(item);
  const isEmpty = LISTS.every(([id]) => lists[id].length === 0);
  return (
    <>
      {/* Not in the part that folds: nothing may close it. */}
      {lists.above.map((text) => (
        <p key={text} className={styles.above}>
          {text}
        </p>
      ))}
      <ResultBox
        heading="What speaks for and against"
        place="weigh"
        note="These are written rules, not AI. Nothing here is sent anywhere. This tool doesn't check laws."
      >
        {isEmpty ? (
          <p className={styles.small}>
            {isNew(item)
              ? 'Answer a question, and see here what it speaks for.'
              : 'These answers speak for nothing yet.'}
          </p>
        ) : (
          <>
            <p className={styles.small}>
              These lists don&apos;t decide. One line can count more than all
              the others.
            </p>
            <div className={styles.frame}>
              <div className={styles.lists}>
                {LISTS.map(([id, heading]) => (
                  <section key={id} aria-label={heading}>
                    <h3 className={styles.heading}>{heading}</h3>
                    {lists[id].length === 0 ? (
                      <p className={styles.small}>{NOTHING[id]}</p>
                    ) : (
                      <ul className={styles.list}>
                        {lists[id].map(({ question, text }) => {
                          const ask = askOf(question);
                          const [first, second] =
                            id === 'unknown' ? [ask, text] : [text, ask];
                          return (
                            <li key={text}>
                              {first}{' '}
                              <span className={styles.small}>{second}</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                ))}
              </div>
            </div>
          </>
        )}
      </ResultBox>
    </>
  );
}
