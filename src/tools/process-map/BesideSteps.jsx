import { useLayoutEffect, useRef, useState } from 'react';
import styles from './BesideSteps.module.css';

const ENOUGH = 1000;

// The steps, and the diagram to the right of them when there is room for both, or
// under them. diagram({ isBeside, chosenId }): chosenId is the step that the visitor is
// in, or was in last.
export default function BesideSteps({ diagram, children }) {
  const boxRef = useRef(null);
  const [isBeside, setIsBeside] = useState(false);
  const [chosenId, setChosenId] = useState(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = () => setIsBeside(box.clientWidth >= ENOUGH);
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(box);
    return () => watcher.disconnect();
  }, []);

  return (
    <div
      ref={boxRef}
      className={`${styles.box} ${isBeside ? styles.beside : ''}`}
      onFocus={({ target }) => {
        const row = target.closest('[data-row]');
        if (row) setChosenId(row.dataset.row);
      }}
    >
      <div>{children}</div>
      <div className={styles.diagram}>{diagram({ isBeside, chosenId })}</div>
    </div>
  );
}
