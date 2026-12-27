import { useState } from 'react';
import { useWholeFocus } from '../../../../lib/useWholeFocus.js';
import Home from './Home.jsx';
import styles from './index.module.css';
import './tokens.css';
import Tool from './Tool.jsx';

// Direction 2, "Unfold": a compact list where the row you press opens in place.
export default function Look({ screen }) {
  useWholeFocus();
  // Another number starts the tool again with its samples.
  const [start, setStart] = useState(0);
  return (
    <div className={styles.look} data-look="unfold">
      {screen === 'home' ? (
        <Home />
      ) : (
        <Tool
          key={start}
          toolId={screen}
          onBringBack={() => setStart(start + 1)}
        />
      )}
    </div>
  );
}
