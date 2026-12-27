import { TextField } from '../../components/FormField.jsx';
import { REASON_LIMIT } from './logic.js';

// R4. Asked for when everyone is placed and nobody is in "Keep informed".
export default function ReasonField({ map, onChange }) {
  return (
    <div data-fields>
      <TextField
        label="Why nobody to keep informed"
        hint="Nearly every change touches someone who can't stop it. If yours doesn't, say why."
        fieldId={`${map.id}-nobodyReason`}
        prompt="such as only the team that asked for it will notice"
        value={map.nobodyReason}
        limit={REASON_LIMIT}
        onChange={onChange}
      />
    </div>
  );
}
