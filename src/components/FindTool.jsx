import { useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { find, isSearch, makeIndex } from '../lib/back/find.js';
import { needs } from '../tools/needs.js';
import { toolPath, tools } from '../tools/registry.js';
import styles from './FindTool.module.css';
import TellMissing from './TellMissing.jsx';

const INDEX = makeIndex(tools, needs);

const Words = ({ tool }) => (
  <>
    <span className={styles.name}>{tool.name}</span>
    <span className={styles.about}>
      {tool.description}
      {!tool.available && '. Coming soon'}
    </span>
  </>
);

// A field that finds a tool while the visitor types what they need, by written rules.
// What is typed is never saved or sent. The matches take the place of what is under
// it: children, which show while nothing is typed and when nothing fits. label: the
// words above the field, with an example in it. Without them it says "Find a tool".
// under: a line of the site right under the field.
export default function FindTool({
  label,
  example = 'Find a tool',
  under,
  children,
  onLeave,
}) {
  const id = useId();
  const [typed, setTyped] = useState('');
  // The line that is read out is there only while the search is in use, and
  // before there is anything to say.
  const [isUsed, setIsUsed] = useState(false);
  const fieldRef = useRef(null);
  const navigate = useNavigate();
  const matches = find(INDEX, typed);
  const isTyped = typed.trim() !== '';
  const isOpen = matches.length > 0 || isSearch(typed);
  const isNone = isOpen && matches.length === 0;

  function pressKey(event) {
    if (event.key !== 'Escape' || !isTyped) return;
    // The first Escape empties it, and does not close the sidebar around it.
    event.preventDefault();
    event.stopPropagation();
    setTyped('');
    fieldRef.current.focus();
  }

  function openFirst(event) {
    event.preventDefault();
    if (!matches[0]?.available) return;
    setTyped('');
    onLeave?.();
    navigate(toolPath(matches[0]));
  }

  // In words, for someone who can't see the list.
  const found =
    matches.length === 1 ? '1 tool fits.' : `${matches.length} tools fit.`;

  return (
    <>
      <search
        className={`${styles.find} ${label ? styles.onPage : ''}`}
        onKeyDown={pressKey}
        onFocus={() => setIsUsed(true)}
        onBlur={({ currentTarget, relatedTarget }) =>
          setIsUsed(currentTarget.contains(relatedTarget))
        }
      >
        <form onSubmit={openFirst}>
          {label && (
            <label htmlFor={id} className={styles.label}>
              {label}
            </label>
          )}
          <input
            ref={fieldRef}
            id={id}
            type="text"
            className={styles.field}
            aria-label={label ? undefined : example}
            placeholder={example}
            autoComplete="off"
            enterKeyHint="go"
            maxLength={120}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </form>
        {under && <p className={styles.under}>{under}</p>}
        {(isUsed || isOpen) && (
          <p role="status" className={isNone ? styles.none : styles.unseen}>
            {isOpen &&
              (matches.length > 0
                ? found
                : 'No tool fits those words. Try others, or look through the list.')}
          </p>
        )}
        {isNone && (
          <div className={styles.missing}>
            <TellMissing />
          </div>
        )}
        {matches.length > 0 && (
          <ul className={styles.list} aria-label="Matching tools">
            {matches.map((tool) => (
              <li key={tool.id}>
                {tool.available ? (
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
                    <Words tool={tool} />
                  </Link>
                ) : (
                  <div className={`${styles.match} ${styles.soon}`}>
                    <Words tool={tool} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </search>
      {matches.length === 0 && children}
    </>
  );
}
