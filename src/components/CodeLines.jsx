import { useState } from 'react';
import styles from './CodeLines.module.css';

// Code with the number of each line beside it, which stays in place while the code
// scrolls, and a band behind some lines. marked: { from, to }. warn: the number of a
// line where something is wrong. isTyped: whether it is a field. children: a function
// that gets className, rows and onScroll, and gives the box with the code.
export default function CodeLines({
  count,
  marked,
  warn,
  isTyped = false,
  boxRef,
  children,
}) {
  const [top, setTop] = useState(0);
  const isMarked = (number) =>
    marked && number >= marked.from && number <= marked.to;
  const nameOf = (number) =>
    [
      styles.number,
      isMarked(number) && styles.marked,
      number === warn && styles.warn,
    ]
      .filter(Boolean)
      .join(' ');
  return (
    <div
      ref={boxRef}
      className={`${styles.code} ${isTyped ? styles.typed : ''}`}
      style={{ '--rows': count }}
    >
      <div className={styles.numbers} aria-hidden="true">
        <div style={{ transform: `translateY(${-top}px)` }}>
          {Array.from({ length: Math.max(1, count) }, (_, index) => (
            <span
              key={index}
              className={nameOf(index + 1)}
              data-marked={isMarked(index + 1) || undefined}
            >
              {index + 1}
            </span>
          ))}
        </div>
      </div>
      {children({
        className: styles.text,
        onScroll: ({ currentTarget }) => setTop(currentTarget.scrollTop),
      })}
    </div>
  );
}
