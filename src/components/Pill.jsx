import { KINDS } from './kinds.js';
import styles from './Pill.module.css';

// kind: allow, refuse or edge. The words always come with the color.
export default function Pill({ kind }) {
  return (
    <span className={`${styles.pill} ${styles[kind]}`}>{KINDS[kind]}</span>
  );
}
