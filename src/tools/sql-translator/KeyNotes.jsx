import styles from './FromWords.module.css';
import { keyNotes } from './tables.js';

// What a key of several columns means. Rule R12.
export default function KeyNotes({ item }) {
  return keyNotes(item).map((text) => (
    <p key={text} className={styles.note}>
      {text}
    </p>
  ));
}
