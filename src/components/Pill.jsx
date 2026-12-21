import styles from './Pill.module.css';

const LABELS = {
  allow: 'It allows',
  refuse: 'It refuses',
  edge: 'Edge case',
};

// kind: allow, refuse or edge. The words always come with the color.
export default function Pill({ kind }) {
  return (
    <span className={`${styles.pill} ${styles[kind]}`}>{LABELS[kind]}</span>
  );
}
