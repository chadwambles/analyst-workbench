import { useId } from 'react';
import Button from '../../components/Button.jsx';
import { UNTITLED } from './logic.js';
import styles from './Versions.module.css';
import { canCopy, READERS, versionOf, versionText } from './versions.js';

const NOT_GIVEN = 'Not given yet';

// The words, or that they are missing. label: what is missing. end: a period,
// when another sentence follows.
function Given({ label, words, end }) {
  return (
    words || (
      <span className={styles.empty}>
        {label && `${label}: `}
        {NOT_GIVEN}
        {end}
      </span>
    )
  );
}

function Need({ need }) {
  if (!need) return null;
  const { lead, words, whole } = need;
  return (
    <p>
      <strong className={styles.strong}>{whole ? lead : `${lead}:`}</strong>
      {!whole && (
        <>
          {' '}
          <Given words={words} />
        </>
      )}
    </p>
  );
}

function Version({ readout, reader, onCopy }) {
  const name = `For the ${reader}`;
  const nameId = useId();
  const reasonId = useId();
  const { title, asOf, bottomLine, need, groups } = versionOf(readout, reader);
  const isReady = canCopy(readout, reader);
  return (
    <section className={styles.version} aria-labelledby={nameId}>
      <div className={styles.top}>
        <h3 id={nameId} className={styles.name}>
          {name}
        </h3>
        <Button
          variant="quiet"
          disabled={!isReady}
          aria-describedby={isReady ? undefined : reasonId}
          onClick={() => onCopy(reader, versionText(readout, reader, UNTITLED))}
        >
          Copy for the {reader}
        </Button>
      </div>
      {!isReady && (
        <p id={reasonId} className={styles.reason}>
          Add a fact that the {reader} gets first.
        </p>
      )}
      <div>
        <p className={styles.title}>{title}</p>
        <p>{asOf ? `As of ${asOf}` : <Given label="As of" />}</p>
      </div>
      <p>
        <strong className={styles.strong}>Bottom line:</strong>{' '}
        <Given words={bottomLine} />
      </p>
      {reader === 'sponsor' && <Need need={need} />}
      {groups.map(({ kind, heading, points }) => (
        <div key={kind}>
          <h4 className={styles.strong}>{heading}</h4>
          <ul className={styles.points}>
            {points.map(({ id, parts: [first, second] }) => (
              <li key={id}>
                <Given label={first.name} words={first.words} end="." />{' '}
                <Given label={second.name} words={second.words} end="." />
              </li>
            ))}
          </ul>
        </div>
      ))}
      {reader === 'team' && <Need need={need} />}
    </section>
  );
}

// R6 and R7. Both versions, filled in from the fields. onCopy gets the reader and
// the text.
export default function Versions({ readout, onCopy }) {
  return (
    <section className={styles.section} aria-label="The two versions">
      <h2 className={styles.heading}>The two versions</h2>
      <div className={styles.versions}>
        {READERS.map((reader) => (
          <Version
            key={reader}
            readout={readout}
            reader={reader}
            onCopy={onCopy}
          />
        ))}
      </div>
    </section>
  );
}
