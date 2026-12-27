import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { findTools } from '../../../../lib/findTools.js';
import { tools } from '../../../../tools/registry.js';
import styles from './Finder.module.css';
import { pathOf } from './paths.js';

// "Find a tool". The matches take the place of the children while something is typed.
// onGo: called when a match is chosen.
export default function Finder({ fieldRef, onGo, children }) {
  const [typed, setTyped] = useState('');
  const [isUsed, setIsUsed] = useState(false);
  const own = useRef(null);
  const ref = fieldRef ?? own;
  const navigate = useNavigate();
  const isOpen = typed.trim() !== '';
  const matches = findTools(tools, typed);
  const found =
    matches.length === 1 ? '1 tool matches.' : `${matches.length} tools match.`;

  function openFirst(event) {
    event.preventDefault();
    if (matches.length === 0) return;
    navigate(pathOf(matches[0]));
    onGo?.();
  }

  // The first Escape empties the field, and leaves the sheet around it open.
  function pressKey(event) {
    if (event.key !== 'Escape' || !isOpen) return;
    event.preventDefault();
    event.stopPropagation();
    setTyped('');
    ref.current.focus();
  }

  return (
    <div className={styles.finder} onKeyDown={pressKey}>
      <search onFocus={() => setIsUsed(true)}>
        <form onSubmit={openFirst}>
          <input
            ref={ref}
            type="text"
            className={styles.field}
            aria-label="Find a tool"
            placeholder="Find a tool"
            autoComplete="off"
            enterKeyHint="go"
            maxLength={60}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </form>
      </search>
      {isUsed && (
        <p
          role="status"
          className={
            isOpen && matches.length === 0 ? styles.none : styles.unseen
          }
        >
          {isOpen &&
            (matches.length > 0
              ? found
              : 'No tools match. Try another word, such as story.')}
        </p>
      )}
      {isOpen ? (
        matches.length > 0 && (
          <ToolLines items={matches} name="Matching tools" onGo={onGo} />
        )
      ) : (
        <div>{children}</div>
      )}
    </div>
  );
}

// Tools with what they do, one under the other.
export function ToolLines({ items, name, onGo }) {
  return (
    <ul className={styles.lines} aria-label={name}>
      {items.map((tool) => (
        <li key={tool.id}>
          {tool.available ? (
            <Link to={pathOf(tool)} className={styles.line} onClick={onGo}>
              <span className={styles.name}>{tool.name}</span>
              <span className={styles.about}>{tool.description}</span>
            </Link>
          ) : (
            <span className={styles.line}>
              <span>{tool.name}</span>
              <span className={styles.about}>
                {tool.description}. Coming soon
              </span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
