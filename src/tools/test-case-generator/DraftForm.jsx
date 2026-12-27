import { useId, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import GrowingField from '../../components/GrowingField.jsx';
import styles from './DraftForm.module.css';
import {
  canDraft,
  draftNeeds,
  hasLimit,
  limitProblem,
  LIMITS,
} from './logic.js';

const CHECK_FIELDS = [
  ['setup', 'Set up', 'what has to be true first?'],
  ['steps', 'Steps', 'what do they do?'],
  ['expected', 'Expected result', 'what should happen?'],
];
const LIMIT_FIELDS = [
  ['limitName', 'What is limited'],
  ['lowest', 'Lowest allowed'],
  ['highest', 'Highest allowed'],
  ['step', 'Smallest step'],
];

// R3 and R4. The check that the cases are drafted from.
// onChange(part, text): an edit. onRemoveLimit: the limit was unticked.
// onDraft: nothing is in the way of drafting.
export default function DraftForm({ check, onChange, onRemoveLimit, onDraft }) {
  const [ticked, setTicked] = useState(false);
  // What stopped the last draft: { field, message }. Any edit clears it.
  const [problem, setProblem] = useState(null);
  const formRef = useRef(null);
  const needsId = useId();
  const problemId = useId();

  const limited = ticked || hasLimit(check);
  const needs = draftNeeds(check);

  function handleChange(part, text) {
    setProblem(null);
    onChange(part, text);
  }

  function handleTick(event) {
    setProblem(null);
    setTicked(event.target.checked);
    if (!event.target.checked) onRemoveLimit();
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!canDraft(check)) return;
    const found = limitProblem(check, limited);
    setProblem(found);
    if (!found) return onDraft();
    formRef.current.querySelector(`[name="${found.field}"]`).focus();
  }

  return (
    <form
      ref={formRef}
      className={styles.form}
      aria-label="Draft cases"
      noValidate
      onSubmit={handleSubmit}
    >
      <div className={styles.check} data-fields>
        {CHECK_FIELDS.map(([part, label, prompt]) => (
          <label key={part} className={styles.item}>
            <span className={styles.label}>{label}</span>
            <GrowingField
              fieldId={`check-${part}`}
              className={styles.text}
              label={label}
              prompt={prompt}
              limit={LIMITS[part]}
              value={check[part]}
              onChange={(text) => handleChange(part, text)}
            />
          </label>
        ))}
      </div>
      <label className={styles.tick}>
        <input type="checkbox" checked={limited} onChange={handleTick} />
        This check has a limit
      </label>
      {limited && (
        <div className={styles.limit}>
          {LIMIT_FIELDS.map(([part, label]) => {
            const isWrong = problem?.field === part;
            return (
              <div key={part} className={styles.item}>
                <label className={styles.item}>
                  <span className={styles.label}>{label}</span>
                  <input
                    type="text"
                    name={part}
                    className={styles.input}
                    autoComplete="off"
                    maxLength={LIMITS[part]}
                    aria-invalid={isWrong || undefined}
                    aria-describedby={isWrong ? problemId : undefined}
                    value={check[part]}
                    onChange={(event) => {
                      // Stays open while the last field is being emptied.
                      setTicked(true);
                      handleChange(part, event.target.value);
                    }}
                  />
                </label>
                {isWrong && (
                  <p id={problemId} role="alert" className={styles.problem}>
                    {problem.message}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className={styles.end}>
        <Button
          type="submit"
          variant="quiet"
          data-field-id="check-draft"
          disabled={Boolean(needs)}
          aria-describedby={needs ? needsId : undefined}
        >
          Draft the cases
        </Button>
        {needs && (
          <p id={needsId} className={styles.needs}>
            {needs}
          </p>
        )}
      </div>
    </form>
  );
}
