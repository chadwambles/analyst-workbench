import { useState } from 'react';
import Folded from '../../components/Folded.jsx';
import styles from './AiTestSet.module.css';
import Judge from './Judge.jsx';
import Numbers from './Numbers.jsx';
import { nameOf, RANGES, summaryOf } from './says.js';

// A part for each version, the newest first and open.
export default function Versions({ item, changeAll, goTo }) {
  // Pasted answers, by version. They are never saved.
  const [answers, setAnswers] = useState({});
  const all = item.versions.toReversed();
  return (
    <div className={styles.versions}>
      {all.map(({ id }, index) => (
        <Folded
          key={id}
          heading={nameOf(item, id)}
          summary={summaryOf(item, id)}
          place={id}
          startsOpen={index === 0}
        >
          <Judge
            item={item}
            version={id}
            answers={answers[id] ?? []}
            changeAll={changeAll}
            goTo={goTo}
            onAnswers={(own) => setAnswers((now) => ({ ...now, [id]: own }))}
          />
          <Numbers item={item} version={id} goTo={goTo} />
        </Folded>
      ))}
      {item.results.length > 0 && <p className={styles.hint}>{RANGES}</p>}
    </div>
  );
}
