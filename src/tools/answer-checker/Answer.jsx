import { useId, useState } from 'react';
import Button from '../../components/Button.jsx';
import FormulaBox from '../../components/FormulaBox.jsx';
import { newId } from '../../lib/ids.js';
import { isFilled } from '../../lib/sheet/work.js';
import styles from './AnswerChecker.module.css';
import { addClaims, MOST_CHARACTERS } from './logic.js';

const EXAMPLE =
  'The first version came out in 2014. According to a 2019 study, 62 percent of users stayed.';
const NOTHING =
  'No sentence here has a number, a name, a quote, a source or a link. You can add a claim yourself.';

// R7 and R8: the answer that was pasted, and the button that cuts it in claims.
export default function Answer({ item, change, changeAll, goTo }) {
  const boxId = useId();
  const noteId = useId();
  const [isTooLong, setIsTooLong] = useState(false);
  // What the last press found, when that is nothing: { text, words }.
  const [said, setSaid] = useState(null);

  function find() {
    const { item: after, added } = addClaims(item, newId);
    if (added.length === 0)
      return setSaid({
        text: item.text,
        words: item.claims.length === 0 ? NOTHING : 'No new claims.',
      });
    const words = `${added.length} ${added.length === 1 ? 'claim' : 'claims'}`;
    changeAll(
      () => after,
      item.claims.length === 0 ? `Found ${words}.` : `Added ${words}.`,
    );
    // The claims are drawn first.
    requestAnimationFrame(() => goTo({ row: added[0], part: 'matters' }));
  }

  return (
    <div className={styles.answer}>
      <label htmlFor={boxId} className={styles.hint}>
        Paste what the AI wrote
      </label>
      <FormulaBox
        isText
        id={boxId}
        fieldId={`${item.id}-text`}
        value={item.text}
        limit={MOST_CHARACTERS}
        example={EXAMPLE}
        describedBy={noteId}
        onTooLong={setIsTooLong}
        onChange={(text) => change((own) => ({ ...own, text }))}
      />
      {isTooLong && (
        <p role="alert" className={styles.problem}>
          That&apos;s too long. The tool reads up to 20,000 characters.
        </p>
      )}
      <div id={noteId} className={styles.hint}>
        <p>
          The answer is saved in this browser, and is in every export. Take out
          what shouldn&apos;t stay on this device.
        </p>
        <p>This tool never sends it.</p>
        <p>
          It looks for English words, and for numbers, names, quotes and links.
        </p>
      </div>
      <div className={styles.find}>
        <Button
          variant="quiet"
          data-press="find"
          disabled={!isFilled(item.text)}
          onClick={find}
        >
          Find the claims
        </Button>
        {item.claims.length > 0 && (
          <p className={styles.hint}>A claim you removed comes back.</p>
        )}
      </div>
      <p aria-live="polite" className={styles.hint}>
        {said?.text === item.text && said.words}
      </p>
    </div>
  );
}
