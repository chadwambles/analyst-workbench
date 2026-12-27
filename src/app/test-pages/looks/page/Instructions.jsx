import { useEffect, useRef } from 'react';
import styles from './Instructions.module.css';
import Press from './Press.jsx';
import Section from './Section.jsx';

// At the end of the page, once the visitor asks for it.
export default function Instructions({ work, onClose }) {
  const { tool, notHere } = work;
  const ref = useRef(null);
  useEffect(() => {
    ref.current.focus();
    ref.current.scrollIntoView({ block: 'nearest' });
  }, []);
  const choice = (words, hint) => (
    <div>
      <Press className={styles.press} onClick={() => notHere(words)}>
        {words}
      </Press>
      <p className={styles.hint}>{hint}</p>
    </div>
  );
  return (
    <div ref={ref} className={styles.box} tabIndex={-1}>
      <Section
        heading="Like this tool? Here are the agentic instructions."
        actions={<Press onClick={onClose}>Close</Press>}
      >
        <p>
          Teach your own AI agent to {tool.skillTask} the way this tool does.
        </p>
        <div className={styles.choices}>
          {choice(
            'Copy instructions',
            'Use it once. Paste it into any AI chat.',
          )}
          {choice(
            'Download skill',
            `Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a ${tool.name.toLowerCase()}.`,
          )}
        </div>
      </Section>
    </div>
  );
}
