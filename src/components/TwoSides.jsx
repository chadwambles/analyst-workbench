import { useRef, useState } from 'react';
import { useAfterPress } from '../lib/useAfterPress.js';
import styles from './TwoSides.module.css';

// The visitor's own text at the left, which stays in view, and what was found in it at the
// right. In one column only the box with the text stays in view. label: what the left
// side is called. before and after: what stands around the box.
export default function TwoSides({ label, before, box, after, children }) {
  const boxRef = useRef(null);
  // What was found comes and goes while somebody types, and the box shouldn't move then.
  const [isTyping, setIsTyping] = useState(false);
  const afterPress = useAfterPress(boxRef);
  return (
    <div className={styles.frame} data-two-sides>
      <div className={`${styles.sides} ${isTyping ? styles.typing : ''}`}>
        <section className={styles.left} aria-label={label}>
          {before}
          <div
            ref={boxRef}
            className={styles.stays}
            data-stays
            onFocus={() => setIsTyping(true)}
            onBlur={() => afterPress(() => setIsTyping(false))}
          >
            {box}
          </div>
          {after}
        </section>
        <div className={styles.right}>{children}</div>
      </div>
    </div>
  );
}
