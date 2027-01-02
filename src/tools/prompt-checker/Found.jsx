import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import CodeBox from '../../components/CodeBox.jsx';
import { copyFound } from '../../components/copyFound.jsx';
import FineBecause from '../../components/FineBecause.jsx';
import Folded from '../../components/Folded.jsx';
import { TextField } from '../../components/FormField.jsx';
import OpenLines from '../../components/OpenLines.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { cutText } from '../../lib/cutText.js';
import { isFilled } from '../../lib/sheet/work.js';
import { showWhole } from '../../lib/useWholeFocus.js';
import { useAfterPress } from '../../lib/useAfterPress.js';
import { addTo, gapIn, putMarks } from './add.js';
import { isEnglish } from './cut.js';
import { isShortRequest } from './findings.js';
import {
  findingsOf,
  isFullOfReasons,
  setReason,
  sheet,
  wasFound,
  withoutOldPrivate,
  withoutOldReasons,
} from './logic.js';
import styles from './PromptChecker.module.css';

const NOTE =
  'These are written rules, not AI. Nothing here is sent anywhere. Try the prompt a few times: the same prompt can give another answer.';
const NO_ROOM = "That doesn't fit. The tool reads up to 20,000 characters.";
const { limit: most, parts } = sheet.tables.keeps;
const { limit: longest } = sheet.fields.prompt;
const FULL = `No more can be added. The limit is ${most} reasons for one prompt.`;
const WHY = "That's fine, because";
const MOST_SHOWN = 300;

const quoted = (words) =>
  `"${words.length > MOST_SHOWN ? `${cutText(words, MOST_SHOWN)}...` : words}"`;
const wordsOf = ({ words, other }) =>
  [words, other?.words].filter(Boolean).map(quoted).join(' and ');
// For who can't see which finding a button belongs to.
const calledOf = (found) =>
  found.words ? `${found.name}, ${cutText(found.words, 60)}` : found.name;
const INSTEAD = {
  clash: 'Take one of them out.',
  example: 'Change the example or the rule.',
};

// R9 and R11. field: gives the box with the prompt.
export default function Found({
  item,
  findings,
  mark,
  field,
  change,
  changeAll,
  copy,
  sayFailed,
}) {
  const ref = useRef(null);
  const afterPress = useAfterPress();
  // The finding whose reason is being typed stays where it is, until the focus leaves it:
  // { key, place }. One whose reason was emptied under "What you kept" is back in the list
  // at once, so the bar can go to it.
  const [held, setHeld] = useState(null);
  const isHeld = (found, place) =>
    held?.key === found.key && held.place === place;
  const open = findings.filter(
    (found) => !found.isKept || isHeld(found, 'list'),
  );
  const kept = findings.filter(
    (found) =>
      (found.isKept && !isHeld(found, 'list')) || isHeld(found, 'kept'),
  );

  function handleLeave({ target, relatedTarget }) {
    const line = target.closest('[data-whole]');
    if (!line || line.contains(relatedTarget) || !document.hasFocus()) return;
    const { place: key } = line.querySelector('[data-place]').dataset;
    afterPress(() => {
      if (line.contains(document.activeElement)) return;
      setHeld((now) => (now?.key === key && now.place === 'list' ? null : now));
    });
  }

  // The line that is now in the place of the one that went, or the heading.
  function goNext(index) {
    const lines = [...ref.current.querySelectorAll('li > [data-fold]')];
    const next = lines[Math.min(index, lines.length - 1)];
    if (next?.getAttribute('aria-expanded') === 'false') next.click();
    const target = next ?? ref.current.querySelector('[data-place="found"]');
    target.focus();
    // On a phone the box with the prompt stays on top.
    showWhole(target);
  }

  function handleReason(found, why) {
    // The bar comes back, and can lie over the field.
    if (why === '')
      requestAnimationFrame(() => showWhole(document.activeElement));
    if (setReason(item, found, why) !== item || why === '')
      return change((own) => setReason(own, found, why));
    // Reasons for what isn't in the prompt any more make room.
    if (isFullOfReasons(withoutOldReasons(item))) return sayFailed(FULL);
    return change((own) => setReason(withoutOldReasons(own), found, why));
  }

  function handlePrompt(index, prompt, added, message, place) {
    if (prompt.length > longest) return sayFailed(NO_ROOM);
    const [named] = (added && /\{\{[^}]+\}\}/.exec(added)) || [];
    const said = named
      ? `${message} Your text goes in the place of ${named} each time.`
      : message;
    flushSync(() =>
      changeAll((own) => withoutOldPrivate({ ...own, prompt }), said, place),
    );
    const gap = added && gapIn(prompt, added);
    if (!gap) return goNext(index);
    // The next key takes the place of the whole gap.
    mark.set('gap', [gap], prompt);
    field().focus();
    return field().setSelectionRange(gap.from, gap.to);
  }

  function bodyOf(found, index) {
    const { id, key, why, add, from, to, other, sign, reason } = found;
    const called = calledOf(found);
    const gap = add && gapIn(item.prompt, add);
    const own = from === null ? null : [{ from, to }, other].filter(Boolean);
    const places = own ?? (gap && [gap]);
    const longer = add && !gap && addTo(item.prompt, add);
    return (
      <>
        <p>{why}</p>
        {id in INSTEAD && <p>{INSTEAD[id]}</p>}
        {gap && <p>It&apos;s in your prompt. Fill in the part in brackets.</p>}
        {add && !gap && (
          <CodeBox
            heading="What to add"
            action="Copy"
            actionName={`Copy what to add: ${called}`}
            text={add}
            wraps
            isRepeated
            isWords
            onCopy={() => copy(add, 'text')}
          />
        )}
        {add && !gap && longer === null && (
          <p>Put this after your last instruction.</p>
        )}
        <div className={styles.buttons}>
          {longer && (
            <Button
              variant="quiet"
              once
              aria-label={`Add to the prompt: ${called}`}
              onClick={() =>
                handlePrompt(index, longer, add, 'Added to the prompt.', key)
              }
            >
              Add to the prompt
            </Button>
          )}
          {id === 'unmarked' && (
            <Button
              variant="quiet"
              once
              aria-label={`Put marks around it: ${called}`}
              onClick={() =>
                handlePrompt(
                  index,
                  // Its place can be from before the last key.
                  putMarks(
                    item.prompt,
                    findingsOf(item).find((one) => one.key === key) ?? found,
                  ),
                  '',
                  'Marks added.',
                  key,
                )
              }
            >
              Put marks around it
            </Button>
          )}
          {places && (
            <Button
              variant="quiet"
              aria-label={`Show it: ${called}`}
              aria-pressed={mark.id === key}
              onClick={() => mark.press(key, places)}
            >
              Show it
            </Button>
          )}
          <FineBecause
            about={called}
            fieldId={`${item.id}-why-${key}`}
            value={reason}
            example="such as: the style guide is in the system prompt"
            limit={parts.why.limit}
            ready={sign === 'above' ? 'It was sent earlier in the chat' : null}
            onStart={() => setHeld({ key, place: 'list' })}
            onChange={(text) => handleReason(found, text)}
            onDone={(isEnter) => {
              flushSync(() => setHeld(null));
              if (isEnter) goNext(index);
            }}
          />
        </div>
      </>
    );
  }

  if (!isFilled(item.prompt))
    return (
      <ResultBox heading="What was found" place="found">
        <p className={styles.quiet}>
          Paste a prompt, and read here what was found.
        </p>
      </ResultBox>
    );

  const isEnglishPrompt = isEnglish(item.prompt);
  const isUnanswered = item.use === '';
  const isQuick =
    item.use === 'once' && isEnglishPrompt && isShortRequest(item.prompt);
  return (
    <div ref={ref} className={styles.found}>
      <ResultBox
        heading="What was found"
        place="found"
        note={NOTE}
        {...(!(isUnanswered && findings.length === 0) &&
          copyFound({ id: `${item.id}-found`, found: wasFound(item), copy }))}
      >
        {isUnanswered && (
          <p className={styles.quiet}>
            Say what it is for first. What is looked for depends on it.
          </p>
        )}
        {!isEnglishPrompt && (
          <p>
            The instructions aren&apos;t in English. Only &quot;Maybe
            private&quot; can find something here.
          </p>
        )}
        {isQuick && <p>A short question doesn&apos;t need a long prompt.</p>}
        {open.length > 0 && (
          <div onBlur={handleLeave}>
            <OpenLines
              name="What to look at"
              items="findings"
              lines={open.map((found, index) => ({
                key: found.key,
                name: found.name,
                words: wordsOf(found),
                isPicked: mark.id === found.key,
                isAlways: found.id === 'private',
                body: () => bodyOf(found, index),
              }))}
            />
          </div>
        )}
        {open.length === 0 && kept.length > 0 && (
          <p>You kept all that was found.</p>
        )}
        {findings.length === 0 && !isUnanswered && isEnglishPrompt && (
          <>
            <p>
              The rules found nothing. That doesn&apos;t mean it&apos;s a good
              prompt. Try it, and look at the answer.
            </p>
            <p>
              This looks for a few private things only. Names, addresses and
              phone numbers can still be in it. The tool Safe to paste looks for
              more.
            </p>
          </>
        )}
      </ResultBox>
      {kept.length > 0 && (
        <Folded heading="What you kept" summary={String(kept.length)}>
          <p className={styles.hint}>
            Empty a reason, and the finding comes back.
          </p>
          <ul className={styles.kept} data-fields>
            {kept.map((found) => (
              <li
                key={found.key}
                onFocus={() => setHeld({ key: found.key, place: 'kept' })}
              >
                <p>{found.name}</p>
                {found.words && (
                  <p className={`${styles.hint} ${styles.words}`}>
                    {wordsOf(found)}
                  </p>
                )}
                <TextField
                  fieldId={`${item.id}-kept-${found.key}`}
                  label={WHY}
                  name={`${WHY}: ${calledOf(found)}`}
                  limit={parts.why.limit}
                  value={found.reason}
                  onChange={(text) => handleReason(found, text)}
                  onSettle={() =>
                    setHeld((now) => (now?.key === found.key ? null : now))
                  }
                />
              </li>
            ))}
          </ul>
        </Folded>
      )}
    </div>
  );
}
