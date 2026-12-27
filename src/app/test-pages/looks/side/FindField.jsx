import { useNavigate } from 'react-router';
import { findTools } from '../../../../lib/findTools.js';
import { tools } from '../../../../tools/registry.js';
import { toolLink } from './findAndGo.js';
import styles from './FindField.module.css';

// Finds a tool while the visitor types. Enter opens the first, and Escape empties
// the field.
export default function FindField({ typed, onType, autoFocus }) {
  const navigate = useNavigate();
  return (
    <form
      role="search"
      className={styles.find}
      onSubmit={(event) => {
        event.preventDefault();
        const [first] = findTools(tools, typed);
        if (first) navigate(toolLink(first));
      }}
    >
      <input
        type="text"
        className={styles.field}
        aria-label="Find a tool"
        placeholder="Find a tool"
        autoComplete="off"
        autoFocus={autoFocus}
        enterKeyHint="go"
        maxLength={60}
        value={typed}
        onChange={(event) => onType(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !typed) return;
          event.preventDefault();
          onType('');
        }}
      />
    </form>
  );
}
