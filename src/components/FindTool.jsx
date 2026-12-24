import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { findTools } from '../lib/findTools.js';
import { toolPath } from '../tools/registry.js';
import styles from './FindTool.module.css';

// A field that finds a tool while the visitor types. floating: the matches lie
// over the page, and go away when the visitor goes elsewhere.
export default function FindTool({ tools, floating = false }) {
  const [typed, setTyped] = useState('');
  // The line that is read out is there only while the search is in use, and
  // before there is anything to say.
  const [isUsed, setIsUsed] = useState(false);
  const boxRef = useRef(null);
  const fieldRef = useRef(null);
  const navigate = useNavigate();
  const matches = findTools(tools, typed);
  const isOpen = typed.trim() !== '';

  useEffect(() => {
    if (!floating || !isOpen) return undefined;
    // Not on blur. Safari gives a pressed link no focus, so the matches would be
    // gone before the press ends.
    const closeOutside = ({ target }) => {
      if (!boxRef.current.contains(target)) setTyped('');
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [floating, isOpen]);

  function pressKey(event) {
    if (event.key !== 'Escape' || !isOpen) return;
    // The first Escape closes the matches, and not the menu around them.
    event.preventDefault();
    setTyped('');
    fieldRef.current.focus();
  }

  function openFirst(event) {
    event.preventDefault();
    if (matches.length === 0) return;
    setTyped('');
    navigate(toolPath(matches[0]));
  }

  // In words, for someone who can't see the list.
  const found =
    matches.length === 1 ? '1 tool matches.' : `${matches.length} tools match.`;

  return (
    <search
      ref={boxRef}
      className={floating ? `${styles.find} ${styles.floating}` : styles.find}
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
      <div className={isOpen ? styles.found : undefined}>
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
                  }}
                >
                  <span className={styles.name}>{tool.name}</span>
                  <span className={styles.about}>{tool.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {(isUsed || isOpen) && (
          <p
            role="status"
            className={matches.length > 0 ? styles.unseen : styles.none}
          >
            {isOpen &&
              (matches.length > 0
                ? found
                : 'No tool matches. Try another word, such as story.')}
          </p>
        )}
      </div>
    </search>
  );
}
