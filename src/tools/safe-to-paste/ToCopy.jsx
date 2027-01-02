import { use } from 'react';
import Button from '../../components/Button.jsx';
import CodeBox from '../../components/CodeBox.jsx';
import Folded from '../../components/Folded.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { PageContext, sessionFor, settled } from './page.js';
import {
  copyText,
  hasChangedSince,
  isReady,
  summary,
  valuesOf,
} from './session.js';
import { calledOf, openIn } from './steps.js';
import styles from './SafeToPaste.module.css';

// R11 and R12: the text with made-up words in it.
export default function ToCopy({ item, copy }) {
  const { page, state } = use(PageContext);
  const session = sessionFor(state, item);
  if (session.text.trim() === '') return null;
  const ready = isReady(session);
  const open = openIn(session);
  const secrets = valuesOf(session).filter(({ kind }) =>
    ['key', 'privatekey', 'password', 'link'].includes(kind),
  );
  const hasReal = valuesOf(session).some(({ choice }) => choice === 'leave');
  const hasSecret = secrets.length > 0;

  async function handleCopy() {
    page.set(settled);
    const copied = copyText(sessionFor(page.get(), item));
    if (!copied) return;
    // Also when the browser doesn't copy, because then the visitor does it by hand.
    keep(copied.session);
    await copy(copied.text, 'text');
  }
  const keep = (own) =>
    page.set((old) => ({ ...old, isTouched: true, session: own }));
  // Marked and copied or dragged by hand, it leaves the page with the same words.
  const handleTaken = () => {
    const copied = copyText(sessionFor(settled(page.get()), item));
    if (copied) keep(copied.session);
  };

  const rest = open.length - 1;
  return (
    <ResultBox
      heading="The text to copy"
      place="copy"
      actions={
        <Button variant="quiet" disabled={!ready} onClick={handleCopy}>
          Copy the text
        </Button>
      }
    >
      {!ready && (
        <p>
          Choose what to do with {calledOf(open[0])}
          {rest > 0 && ` and ${rest} more`}. Then the text is here.
        </p>
      )}
      {ready && (
        <>
          {hasChangedSince(session) && (
            <p>
              You changed something after copying. Copy the text again, or an
              answer to the old one may not fit.
            </p>
          )}
          <div onCopy={handleTaken} onDragStart={handleTaken}>
            <CodeBox
              heading={
                hasReal ? 'With real values still in it' : 'With made-up words'
              }
              text={copyText(session).text}
              wraps
              isWords
            />
          </div>
          <div className={styles.lines}>
            <p>{summary(session)}</p>
            <p>
              Read it once yourself. This can miss a name, and it doesn&apos;t
              know what is secret at your work.
            </p>
            <p className={styles.small}>
              The rest of the story can still show who it is.
            </p>
            {hasSecret && (
              <p>
                Was this key or password ever in an email, a chat, a log or an
                AI? Then make a new one and switch the old one off. Taking it
                out of this text is not enough.
              </p>
            )}
          </div>
        </>
      )}
      <Folded heading="What this doesn't look for">
        <p className={styles.small}>
          A key or password without a word such as &quot;password:&quot; in
          front of it. User names, passports and licenses, health, pay, places,
          other dates, and what is secret at your work. A link that anyone can
          open is private too. Add those yourself.
        </p>
      </Folded>
    </ResultBox>
  );
}
