import styles from './FirstScreen.module.css';
import Press from './Press.jsx';

// The words of each tool's own first screen.
const FIRST = {
  'risk-log': [
    'What could go wrong?',
    'For each risk, write the cause, what could happen, and what that would lead to. The tool points out worries too vague to act on, high risks with no next step, and things that have already happened.',
  ],
  'vendor-scorecard': [
    'Which one should you buy?',
    'List what you need and how much it matters. Then score two to four products, with proof for each score. The tool adds up the points, and flags a score without proof, a product that misses a must-have, and totals that are too close to call.',
  ],
  'process-map': [
    'Show how the work really gets done',
    'List the steps and who does them, and the diagram draws itself. The tool asks what happens when the answer is no.',
  ],
};

export default function FirstScreen({
  toolId,
  work,
  onStartAgain,
  onInstructions,
}) {
  const [heading, text] = FIRST[toolId];
  const { item, items } = work.tool.words;
  return (
    <div className={styles.first}>
      <h2 className={styles.heading}>{heading}</h2>
      <p className={styles.text}>{text}</p>
      <div>
        <Press isFilled onClick={work.create}>
          Start your first {item}
        </Press>
      </div>
      <div className={styles.others}>
        <Press onClick={onStartAgain}>Bring back the sample {items}</Press>
        {[`Import ${items}`, 'Restore backup'].map((words) => (
          <Press key={words} onClick={() => work.notHere(words)}>
            {words}
          </Press>
        ))}
        <Press onClick={onInstructions}>Agent instructions</Press>
      </div>
    </div>
  );
}
