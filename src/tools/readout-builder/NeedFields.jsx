import { ChoiceField, TextField } from '../../components/FormField.jsx';
import { NEEDS } from './choices.js';
import { LIMITS } from './logic.js';
import styles from '../../components/SheetTool.module.css';

const HEADING = 'What you need and what to remember';

// R5. What goes around the facts. onChange gets the part and its value.
export default function NeedFields({ readout, onChange }) {
  const text = (part, label, prompt, hint) => (
    <TextField
      label={label}
      hint={hint}
      fieldId={`${readout.id}-${part}`}
      prompt={prompt}
      value={readout[part]}
      limit={LIMITS[part]}
      onChange={(value) => onChange(part, value)}
    />
  );
  const { need } = readout;
  return (
    <section className={styles.section} aria-label={HEADING} data-fields>
      <h2 className={styles.heading}>{HEADING}</h2>
      <div className={styles.pair}>
        <ChoiceField
          label="What you need from the sponsor"
          fieldId={`${readout.id}-need`}
          choices={NEEDS}
          value={need}
          onChange={(value) => onChange('need', value)}
        />
      </div>
      {(need === 'decision' || need === 'help') && (
        <>
          {text(
            'needWhat',
            'What exactly?',
            need === 'decision'
              ? 'such as decide whether we open in all five stores or in three'
              : 'such as find two people to test on Friday',
            "The team's version says this too.",
          )}
          <div className={styles.pair}>
            {text(
              'needBy',
              'By when?',
              'such as May 20',
              "Finishes the words 'needed by', such as 'May 20' or 'the end of the month'.",
            )}
          </div>
        </>
      )}
      {text(
        'bottomLine',
        'Bottom line',
        'the one sentence both should remember',
        'If they read only one sentence, which one? Both versions start with it.',
      )}
      <div className={styles.pair}>
        {text('asOf', 'As of', 'such as May 14, 2027')}
      </div>
    </section>
  );
}
