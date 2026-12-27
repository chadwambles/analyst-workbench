import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { findTools } from '../lib/findTools.js';
import { toolPath, tools } from '../tools/registry.js';
import styles from './FindTool.module.css';

// A field that finds a tool while the visitor types. The matches take the place of
// what is under it: children, which show while nothing is typed. under: a line of the
// site right under the field.
export default function FindTool({ under, children, onLeave }) {
  const [typed, setTyped] = useState('');
  // The line that is read out is there only while the search is in use, and
  // before there is anything to say.
  const [isUsed, setIsUsed] = useState(false);
  const fieldRef = useRef(null);
  const navigate = useNavigate();
  const matches = findTools(tools, typed);
  const isOpen = typed.trim() !== '';

  function pressKey(event) {
    if (event.key !== 'Escape' || !isOpen) return;
    // The first Escape empties it, and does not close the sidebar around it.
    event.preventDefault();
    event.stopPropagation();
    setTyped('');
    fieldRef.current.focus();
  }

  function openFirst(event) {
    event.preventDefault();
    if (matches.length === 0) return;
    setTyped('');
    onLeave?.();
    navigate(toolPath(matches[0]));
  }

  // In words, for someone who can't see the list.
  const found =
    matches.length === 1 ? '1 tool matches.' : `${matches.length} tools match.`;

  return (
    <>
      <search
        className={styles.find}
        onKeyDown={pressKey}
        onFocus={() => setIsUsed(true)}
        onBlur={({ currentTarget, relatedTarget }) =>
          setIsUsed(currentTarget.contains(relatedTarget))
        }
      >
        <form onSubmit={openFirst}>
          <input
            ref={fieldRef}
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
        {under && <p className={styles.under}>{under}</p>}
        {(isUsed || isOpen) && (
          <p
            role="status"
            className={matches.length > 0 ? styles.unseen : styles.none}
          >
            {isOpen &&
              (matches.length > 0
                ? found
                : 'No tools match. Try another word, such as story.')}
          </p>
        )}
        {matches.length > 0 && (
          <ul className={styles.list} aria-label="Matching tools">
            {matches.map((tool) => (
              <li key={tool.id}>
                <Link
                  to={toolPath(tool)}
                  className={styles.match}
                  onClick={() => {
                    // The pressed link is about to go.
                    fieldRef.current.focus({ preventScroll: true });
                    setTyped('');
                    onLeave?.();
                  }}
                >
                  <span className={styles.name}>{tool.name}</span>
                  <span className={styles.about}>{tool.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </search>
      {!isOpen && children}
    </>
  );
}
