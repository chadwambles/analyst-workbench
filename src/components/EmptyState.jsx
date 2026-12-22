import styles from './EmptyState.module.css';
import Panel from './Panel.jsx';

// The first screen of a tool with no work in it yet. children: the button to
// start, and any other way to begin. more: what goes under the buttons.
export default function EmptyState({ heading, text, more, children }) {
  return (
    <Panel>
      <div className={styles.empty}>
        <h2>{heading}</h2>
        <p className={styles.text}>{text}</p>
        <div className={styles.buttons}>{children}</div>
        {more}
      </div>
    </Panel>
  );
}
