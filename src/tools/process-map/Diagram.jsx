import Drawing from '../../components/Drawing.jsx';
import { measureText, useFont } from '../../lib/drawing.js';
import { layOut, toShapes } from './diagram.js';
import styles from './Diagram.module.css';

// R5. Drawn from the list of steps alone. steps can be a moment behind the list,
// while the visitor types who does one of them. children: a button for it.
export default function Diagram({ title, steps, children }) {
  useFont(); // Draws again once the text can be measured.
  const drawing = layOut(steps, measureText);
  return (
    <section className={styles.diagram} aria-label="Diagram">
      <h2 className={styles.heading}>Diagram</h2>
      {children}
      <Drawing
        name="Diagram"
        label={`Diagram of ${title}. The table of steps above says the same in words.`}
        width={drawing.width}
        height={drawing.height}
        shapes={toShapes(drawing)}
      />
    </section>
  );
}
