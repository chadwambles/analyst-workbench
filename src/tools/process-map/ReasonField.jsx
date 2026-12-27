import { TextField } from '../../components/FormField.jsx';
import { REASON_LIMIT } from './logic.js';

// R4. Asked for when nothing else is missing and no step is a question.
export default function ReasonField({ map, onChange }) {
  return (
    <div data-fields>
      <TextField
        label="Why nothing can go wrong"
        fieldId={`${map.id}-noQuestionReason`}
        prompt="what makes you sure?"
        value={map.noQuestionReason}
        limit={REASON_LIMIT}
        onChange={onChange}
      />
    </div>
  );
}
