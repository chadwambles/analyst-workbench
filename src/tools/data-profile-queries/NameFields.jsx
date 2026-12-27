import { useRef } from 'react';
import { ChoiceField, TextField } from '../../components/FormField.jsx';
import styles from '../../components/SheetTool.module.css';
import { DATABASES, NAME_LIMIT, titleFollows } from './logic.js';

const CHOICES = Object.fromEntries(
  Object.entries(DATABASES).map(([id, { words }]) => [id, words]),
);

// What the table is called in the database, and which database that is.
// onRename gets the name, and whether the title follows it.
export default function NameFields({ table, onRename, onDatabase }) {
  const follows = useRef(false);
  return (
    <div className={styles.pair} data-fields>
      <div
        onFocus={() => {
          follows.current = titleFollows(table);
        }}
      >
        <TextField
          label="Name in the database"
          fieldId={`${table.id}-name`}
          exact
          prompt="such as sales.orders"
          value={table.name}
          limit={NAME_LIMIT}
          onChange={(text) => onRename(text, follows.current)}
        />
      </div>
      <ChoiceField
        label="Database"
        fieldId={`${table.id}-database`}
        choices={CHOICES}
        empty={null}
        value={table.database}
        onChange={onDatabase}
      />
    </div>
  );
}
