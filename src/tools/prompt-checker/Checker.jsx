import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import Folded from '../../components/Folded.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import FormulaBox from '../../components/FormulaBox.jsx';
import TwoSides from '../../components/TwoSides.jsx';
import { cutText } from '../../lib/cutText.js';
import { isFilled } from '../../lib/sheet/work.js';
import { useFormulaMark } from '../../lib/useFormulaMark.js';
import { useRest } from '../../lib/useRest.js';
import { cut } from './cut.js';
import Found from './Found.jsx';
import { findingsOf, sheet, withoutOldPrivate } from './logic.js';
import styles from './PromptChecker.module.css';

const USES = {
  once: 'A one-time question',
  again: 'Used again and again',
};
const EXAMPLE =
  'Write 5 questions for an interview with a nurse about planning shifts.';
const { limit } = sheet.fields.prompt;
const REST = 400;

const KINDS = {
  instructions: ['Instructions', 'with instructions', 'with instructions'],
  material: ['Material', 'with material', 'with material'],
  place: ['A place for material', 'place for material', 'places for material'],
  example: ['Example', 'example', 'examples'],
};
const MOST_SHOWN = 200;

// Under the prompt: which part was read as what.
function HowItWasRead({ prompt }) {
  const parts = cut(prompt).filter(
    ({ kind, from, to }) =>
      kind in KINDS && prompt.slice(from, to).trim() !== '',
  );
  const counted = Object.entries(KINDS)
    .map(([kind, [, one, more]]) => {
      const count = parts.filter((part) => part.kind === kind).length;
      return count > 0 && `${count} ${count === 1 ? one : more}`;
    })
    .filter(Boolean);
  const isWhole = parts.length === 1;
  return (
    <Folded
      heading="How it was read"
      summary={
        isWhole
          ? 'All of it was read as instructions.'
          : `Parts: ${counted.join(', ')}`
      }
    >
      <ul
        className={styles.parts}
        aria-label="How it was read, part by part"
        // The keyboard has to reach the list to scroll it.
        tabIndex={0}
      >
        {parts.map(({ kind, from, to }) => {
          const words = prompt.slice(from, to).trim();
          return (
            <li key={from}>
              <span className={styles.hint}>{KINDS[kind][0]}</span>
              <p className={styles.words}>
                {words.length > MOST_SHOWN
                  ? `${cutText(words, MOST_SHOWN)}...`
                  : words}
              </p>
            </li>
          );
        })}
      </ul>
    </Folded>
  );
}

// The prompt at the left, and what was found in it at the right.
export default function Checker({
  item,
  change,
  changeAll,
  copy,
  sayFailed,
  went,
}) {
  const promptId = useId();
  const noteId = useId();
  const partsRef = useRef(null);
  const [isTooLong, setIsTooLong] = useState(false);
  const mark = useFormulaMark(went, item.prompt, 'prompt');
  // While somebody types, what was found waits for the typing to rest. A change by a
  // button shows at once.
  const [typed, setTyped] = useState(null);
  const rested = useRest(item.prompt, REST);
  const isBusy = typed === item.prompt && rested !== item.prompt;
  const findings = findingsOf(isBusy ? { ...item, prompt: rested } : item);
  const isEmpty = !isFilled(item.prompt);

  const marks = isBusy
    ? []
    : [
        ...mark.marks,
        ...findings
          .filter(({ from, isKept }) => from !== null && !isKept)
          .flatMap(({ from, to, other }) => [{ from, to }, other])
          .filter(Boolean)
          .map(({ from, to }) => ({ from, to, isQuiet: true })),
      ];
  // What is private and was taken out goes from the reasons too, as soon as the typing is over. What a
  // closed page left goes when the prompt is opened again.
  const forget = () => {
    if (withoutOldPrivate(item) !== item) change(withoutOldPrivate);
  };
  const forgetFirst = useEffectEvent(forget);
  useEffect(() => forgetFirst(), [item.id]);
  const field = () =>
    partsRef.current.querySelector(`[data-field-id="${item.id}-prompt"]`);

  return (
    <div
      ref={partsRef}
      onBlur={({ target }) =>
        target === field() && document.hasFocus() && forget()
      }
    >
      <TwoSides
        label="The prompt"
        before={
          <>
            <div className={styles.head}>
              <h2 className={styles.heading}>The prompt</h2>
              {!isEmpty && (
                <Button
                  variant="small"
                  aria-label="Copy the prompt"
                  onClick={() => copy(item.prompt, 'prompt')}
                >
                  Copy
                </Button>
              )}
            </div>
            <div className={styles.use}>
              <ChoiceField
                label="What is it for?"
                fieldId={`${item.id}-use`}
                choices={USES}
                value={item.use}
                onChange={(use) => change((own) => ({ ...own, use }))}
              />
            </div>
            <label htmlFor={promptId} className={styles.hint}>
              Prompt
            </label>
          </>
        }
        box={
          <FormulaBox
            isText
            id={promptId}
            fieldId={`${item.id}-prompt`}
            value={item.prompt}
            limit={limit}
            example={EXAMPLE}
            marks={marks}
            show={mark.show}
            describedBy={noteId}
            onTooLong={setIsTooLong}
            onChange={(prompt) => {
              setTyped(prompt);
              change((own) => ({ ...own, prompt }));
            }}
          />
        }
        after={
          <>
            {isTooLong && (
              <p role="alert" className={styles.problem}>
                That&apos;s too long. The tool reads up to 20,000 characters.
              </p>
            )}
            <p id={noteId} className={styles.hint}>
              Your prompt is saved in this browser, because people come back to
              it. It is never sent.
            </p>
            <p aria-live="polite" className={styles.unseen}>
              {mark.said}
            </p>
            {!isEmpty && <HowItWasRead prompt={item.prompt} />}
          </>
        }
      >
        <Found
          key={item.id}
          item={item}
          findings={findings}
          mark={mark}
          field={field}
          change={change}
          changeAll={(...args) => {
            setTyped(null);
            changeAll(...args);
          }}
          copy={copy}
          sayFailed={sayFailed}
        />
      </TwoSides>
    </div>
  );
}
