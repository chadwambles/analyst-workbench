import { useLayoutEffect, useRef, useState } from 'react';
import Home from './Home.jsx';
import ToolScreen from './ToolScreen.jsx';
import styles from './Look.module.css';
import './tokens.css';

export default function Look({ screen }) {
  // Counts up to start again with the samples.
  const [round, setRound] = useState(0);
  const boxRef = useRef(null);

  // The table and the panel scroll by themselves, so the look has to know how much
  // of the window is left under the bar of the trial, which can wrap.
  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = () => {
      const above = box.getBoundingClientRect().top + window.scrollY;
      box.style.setProperty('--above', `${Math.max(0, above)}px`);
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(document.body);
    return () => watcher.disconnect();
  }, []);

  return (
    <div ref={boxRef} data-look="side" className={styles.look}>
      {screen === 'home' ? (
        <Home />
      ) : (
        <ToolScreen
          key={round}
          toolId={screen}
          onBringBack={() => setRound((count) => count + 1)}
        />
      )}
    </div>
  );
}
