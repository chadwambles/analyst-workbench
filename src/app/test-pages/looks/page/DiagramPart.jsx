import Drawing from '../../../../components/Drawing.jsx';
import { measureText, useFont } from '../../../../lib/drawing.js';
import { layOut, toShapes } from '../../../../tools/process-map/diagram.js';
import styles from './DiagramPart.module.css';
import Press from './Press.jsx';

// Drawn from the list of steps alone. typingWho: see Rows. Until the visitor leaves
// that field, its step stays in the lane it was in.
export default function DiagramPart({ work, typingWho }) {
  useFont(); // Draws again once the text can be measured.
  const { title, steps } = work.item;
  if (!steps.some(({ name }) => name.trim() !== '')) return null;
  const drawing = layOut(
    steps.map((step) =>
      step.id === typingWho?.id ? { ...step, who: typingWho.who } : step,
    ),
    measureText,
  );
  return (
    <section className={styles.diagram} aria-label="Diagram">
      <div className={styles.top}>
        <h2>Diagram</h2>
        <Press onClick={() => work.notHere('Download picture')}>
          Download picture
        </Press>
      </div>
      <div className={styles.drawing}>
        <Drawing
          name="Diagram"
          label={`Diagram of ${title}. The table of steps above says the same in words.`}
          width={drawing.width}
          height={drawing.height}
          shapes={toShapes(drawing)}
        />
      </div>
    </section>
  );
}
