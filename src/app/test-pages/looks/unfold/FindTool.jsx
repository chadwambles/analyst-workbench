import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { findTools } from '../../../../lib/findTools.js';
import { tools } from '../../../../tools/registry.js';
import { lookPath } from '../names.js';
import styles from './FindTool.module.css';
import parts from './parts.module.css';

const pathOf = ({ id }) => lookPath('unfold', id);

// As components/FindTool.jsx, with links that stay in this look.
export default function FindTool() {
  const [typed, setTyped] = useState('');
  const boxRef = useRef(null);
  const fieldRef = useRef(null);
  const navigate = useNavigate();
  const matches = findTools(tools, typed);
  const isOpen = typed.trim() !== '';

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = ({ target, type }) => {
      // In Safari a press on a button gives the focus to the page around it.
      if (type === 'focusin' && target.contains(boxRef.current)) return;
      if (!boxRef.current.contains(target)) setTyped('');
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [isOpen]);

  return (
    <search
      ref={boxRef}
      className={styles.find}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !isOpen) return;
        event.stopPropagation();
        setTyped('');
        fieldRef.current.focus();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (matches.length > 0) navigate(pathOf(matches[0]));
        }}
      >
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
      {isOpen && (
        <div className={styles.found}>
          <p
            role="status"
            className={matches.length > 0 ? parts.unseen : styles.none}
          >
            {matches.length === 0 &&
              'No tools match. Try another word, such as story.'}
            {matches.length === 1 && '1 tool matches.'}
            {matches.length > 1 && `${matches.length} tools match.`}
          </p>
          <ul aria-label="Matching tools">
            {matches.map((tool) => (
              <li key={tool.id}>
                <Link to={pathOf(tool)} className={styles.match}>
                  <span className={styles.name}>{tool.name}</span>
                  <span className={parts.small}>{tool.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </search>
  );
}
