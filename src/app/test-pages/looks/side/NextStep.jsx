import Press from './Press.jsx';
import Status, { Hollow } from './Status.jsx';
import styles from './NextStep.module.css';

// The one next step. inTable: its button is in the empty table already.
export default function NextStep({ work, inTable, onGo }) {
  const { next, ready, status } = work;
  return (
    <div className={styles.step} data-next={next ? 'open' : undefined}>
      {next ? (
        <>
          <p className={styles.words}>
            <Hollow />
            <span>
              <span className={styles.unseen}>What is missing: </span>
              {next.message}
            </span>
          </p>
          {!inTable && (
            <Press filled onClick={() => onGo(next.goTo)}>
              {next.action}
            </Press>
          )}
        </>
      ) : (
        <Status isReady={ready}>{status}</Status>
      )}
    </div>
  );
}
