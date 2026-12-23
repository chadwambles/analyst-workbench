import styles from './Pill.module.css';

// color: allow, refuse or edge. children: the tool's words for the kind, which
// always come with the color.
export default function Pill({ color, children }) {
  return <span className={`${styles.pill} ${styles[color]}`}>{children}</span>;
}
