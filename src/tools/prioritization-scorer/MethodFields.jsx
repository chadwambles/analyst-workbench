import { ChoiceField, TextField } from '../../components/FormField.jsx';
import styles from '../../components/SheetTool.module.css';
import {
  hasTooManyMusts,
  MUST_REASON_LIMIT,
  REACH_UNIT_LIMIT,
} from './logic.js';
import { METHODS } from './values.js';

const CHOICES = Object.fromEntries(
  Object.entries(METHODS).map(([method, { words }]) => [method, words]),
);

// R3, R4 and R7. How the options are scored, and what is about all of them.
export default function MethodFields({
  ranking,
  onMethod,
  onReachUnit,
  onMustReason,
}) {
  return (
    <div className={styles.pair} data-fields>
      <ChoiceField
        label="Method"
        hint={METHODS[ranking.method].line}
        fieldId={`${ranking.id}-method`}
        choices={CHOICES}
        empty={null}
        value={ranking.method}
        onChange={onMethod}
      />
      {ranking.method === 'rice' && (
        <TextField
          label="Reach counts"
          fieldId={`${ranking.id}-reachUnit`}
          prompt="such as customers per quarter"
          value={ranking.reachUnit}
          limit={REACH_UNIT_LIMIT}
          onChange={onReachUnit}
        />
      )}
      {hasTooManyMusts(ranking) && (
        <TextField
          label="Why more than 60%"
          hint="Musts should leave room to give something up. If yours can't, say why."
          fieldId={`${ranking.id}-mustReason`}
          prompt="such as the law requires all of it"
          value={ranking.mustReason}
          limit={MUST_REASON_LIMIT}
          onChange={onMustReason}
        />
      )}
    </div>
  );
}
