import { useLayoutEffect, useRef } from 'react';
import Button from './Button.jsx';
import styles from './Workspace.module.css';

// title names the page for screen readers when no heading shows on screen.
// items and editor are usually Panels. Leave out items for a tool with one
// thing to edit. editorOpen only matters under 700px, where one column shows.
export default function Workspace({
  title,
  items,
  itemsLabel,
  editor,
  editorOpen = false,
  onBack,
  backLabel,
}) {
  const itemsRef = useRef(null);
  const editorRef = useRef(null);
  const wasOpen = useRef(editorOpen);
  const returnTo = useRef(null);

  // When one column replaces the other, keyboard focus has to follow.
  useLayoutEffect(() => {
    if (wasOpen.current === editorOpen) return;
    wasOpen.current = editorOpen;
    const itemsColumn = itemsRef.current;
    if (!itemsColumn) return;

    if (editorOpen) {
      if (getComputedStyle(itemsColumn).display !== 'none') return;
      const active = document.activeElement;
      returnTo.current = itemsColumn.contains(active) ? active : itemsColumn;
      editorRef.current.focus();
    } else if (returnTo.current) {
      const target = returnTo.current;
      returnTo.current = null;
      (target.isConnected ? target : itemsColumn).focus();
    }
  }, [editorOpen]);

  if (!items) {
    return (
      <main className={styles.workspace}>
        {title && <h1 className={styles.title}>{title}</h1>}
        <div className={styles.column}>{editor}</div>
      </main>
    );
  }

  return (
    <main
      className={`${styles.workspace} ${styles.withItems} ${
        editorOpen ? styles.editorOpen : ''
      }`}
    >
      {title && <h1 className={styles.title}>{title}</h1>}
      <section
        ref={itemsRef}
        tabIndex={-1}
        aria-label={itemsLabel}
        className={`${styles.column} ${styles.items}`}
      >
        {items}
      </section>
      <section
        ref={editorRef}
        tabIndex={-1}
        aria-label="Editor"
        className={`${styles.column} ${styles.editor}`}
      >
        <div className={styles.back}>
          <Button variant="white" onClick={onBack}>
            {backLabel}
          </Button>
        </div>
        {editor}
      </section>
    </main>
  );
}
