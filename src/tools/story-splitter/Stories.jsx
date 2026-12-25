import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { storiesOf, toList } from './slices.js';
import styles from './Stories.module.css';

// R10. Each slice as a story of its own.
export default function Stories({ item: story, copy }) {
  const stories = storiesOf(story);
  if (stories.length === 0) return null;
  return (
    <ResultBox
      heading="As stories"
      actions={
        <Button variant="quiet" onClick={() => copy(toList(story), 'stories')}>
          Copy stories
        </Button>
      }
      note="Build them in this order. After each one, somebody can do something new."
    >
      <ol className={styles.list}>
        {stories.map(({ number, text }) => (
          <li key={number} value={number}>
            {text}
          </li>
        ))}
      </ol>
    </ResultBox>
  );
}
