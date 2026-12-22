import { useLayoutEffect, useRef } from 'react';
import Button from './Button.jsx';
import styles from './Workspace.module.css';

// title names the page for screen readers when no heading shows on screen.
// items and editor are usually Panels. Leave out items for a tool with one
// thing to edit. notice goes above both. editorOpen only matters under 700px, where one column shows.
export default function Workspace({
  title,
  notice,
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
      // What opened inside, such as the import, can ask for the focus.
      const column = editorRef.current;
      (column.querySelector('[data-takes-focus]') ?? column).focus();
    } else if (returnTo.current) {
      const target = returnTo.current;
      returnTo.current = null;
      (target.isConnected ? target : itemsColumn).focus();
    }
  }, [editorOpen]);

  if (!items) {
    return (
      <main
        tabIndex={-1}
        className={`${styles.workspace} ${notice ? styles.withNotice : ''}`}
      >
        {title && <h1 className={styles.title}>{title}</h1>}
        {notice && <div className={styles.notice}>{notice}</div>}
        <div className={styles.column}>{editor}</div>
      </main>
    );
  }

  return (
    <main
      tabIndex={-1}
      className={`${styles.workspace} ${styles.withItems} ${
        editorOpen ? styles.editorOpen : ''
      } ${notice ? styles.withNotice : ''}`}
    >
      {title && <h1 className={styles.title}>{title}</h1>}
      {notice && <div className={styles.notice}>{notice}</div>}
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
