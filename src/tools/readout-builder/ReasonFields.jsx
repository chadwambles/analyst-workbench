import { TextField } from '../../components/FormField.jsx';
import { asksWhyNoProblem, asksWhyOneSided, LIMITS } from './logic.js';
import styles from '../../components/SheetTool.module.css';

// R4. The two reasons, each only when it is needed. onChange gets the part and
// its text.
export default function ReasonFields({ readout, onChange }) {
  const reason = (part, label, prompt) => (
    <TextField
      label={label}
      hint="Only for you. It is not in either version."
      fieldId={`${readout.id}-${part}`}
      prompt={prompt}
      value={readout[part]}
      limit={LIMITS[part]}
      onChange={(value) => onChange(part, value)}
    />
  );
  const noProblem = asksWhyNoProblem(readout);
  const oneSided = asksWhyOneSided(readout);
  if (!noProblem && !oneSided) return null;
  return (
    <div className={styles.section} data-fields>
      {noProblem &&
        reason(
          'noProblemReason',
          'Why there is no problem',
          'what makes you sure?',
        )}
      {oneSided &&
        reason(
          'oneVersionReason',
          'Why only one of them hears about a problem',
          'why not the other one too?',
        )}
    </div>
  );
}
