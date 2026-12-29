import Button from '../../components/Button.jsx';
import styles from './FromWords.module.css';

// One question at a time, with its choices as buttons. Rule R16.
export default function Asked({ asks, onAnswer }) {
  const [one] = asks;
  if (!one) return null;
  return (
    <div
      className={styles.asked}
      data-asked
      data-on-ground
      role="group"
      aria-label="Question"
    >
      <p>{one.text}</p>
      <div className={styles.choices}>
        {one.choices.map(({ means, words }) => (
          <Button
            key={means}
            variant="quiet"
            onClick={() => onAnswer(one.words, means)}
          >
            {words}
          </Button>
        ))}
        <Button variant="quiet" onClick={() => onAnswer(one.words, 'none')}>
          None of these
        </Button>
      </div>
    </div>
  );
}
