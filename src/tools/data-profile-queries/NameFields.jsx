import { useId, useRef } from 'react';
import GrowingField from '../../components/GrowingField.jsx';
import styles from './NameFields.module.css';
import { DATABASES, NAME_LIMIT, titleFollows } from './logic.js';

// What the table is called in the database, and which database that is.
// onRename gets the name, and whether the title follows it.
export default function NameFields({ table, onRename, onDatabase }) {
  const databaseId = useId();
  const follows = useRef(false);
  return (
    <div className={styles.fields} data-fields>
      <label
        className={styles.name}
        onFocus={() => {
          follows.current = titleFollows(table);
        }}
      >
        <span className={styles.label}>Name in the database</span>
        <GrowingField
          fieldId={`${table.id}-name`}
          className={styles.field}
          label="Name in the database"
          exact
          prompt="such as sales.orders"
          value={table.name}
          limit={NAME_LIMIT}
          onChange={(text) => onRename(text, follows.current)}
        />
      </label>
      <div className={styles.database}>
        <label className={styles.label} htmlFor={databaseId}>
          Database
        </label>
        <span className={styles.choice}>
          <select
            id={databaseId}
            className={styles.select}
            value={table.database}
            onChange={(event) => onDatabase(event.target.value)}
          >
            {Object.entries(DATABASES).map(([id, { words }]) => (
              <option key={id} value={id}>
                {words}
              </option>
            ))}
          </select>
        </span>
      </div>
    </div>
  );
}
