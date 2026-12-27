import { useEffect, useRef } from 'react';
import Drawing from '../../../../components/Drawing.jsx';
import { measureText, useFont } from '../../../../lib/drawing.js';
import { layOut, toShapes } from '../../../../tools/process-map/diagram.js';
import Press from './Press.jsx';
import styles from './Diagram.module.css';

const AROUND = 4;

// The chosen step, with a ring behind it. The start comes before the first step.
function withRing(drawing, place) {
  const shapes = toShapes(drawing);
  if (place < 0) return shapes;
  const { x, y, width, height } = drawing.boxes[place + 1];
  // Over the lanes, which come first, and under everything else.
  const lanes = drawing.lanes.reduce(
    (count, { lines }) => count + 1 + lines.length,
    0,
  );
  return shapes.toSpliced(lanes, 0, {
    type: 'box',
    x: x - AROUND,
    y: y - AROUND,
    width: width + 2 * AROUND,
    height: height + 2 * AROUND,
    radius: AROUND,
    fill: 'pick',
    line: 'accent',
  });
}

// chosenId: the step whose fields are open. The drawing scrolls to it.
export default function Diagram({ title, steps, chosenId, onPicture, close }) {
  useFont(); // Draws again once the text can be measured.
  const boxRef = useRef(null);
  const drawing = layOut(steps, measureText);
  const place = steps.findIndex(({ id }) => id === chosenId);
  const box = place < 0 ? null : drawing.boxes[place + 1];
  const [x, y, width, height] = box
    ? [box.x, box.y, box.width, box.height]
    : [];

  useEffect(() => {
    if (x === undefined) return;
    const area = boxRef.current.querySelector('[role="group"]');
    const isInView =
      x >= area.scrollLeft &&
      y >= area.scrollTop &&
      x + width <= area.scrollLeft + area.clientWidth &&
      y + height <= area.scrollTop + area.clientHeight;
    if (isInView) return;
    area.scrollTo(
      x - (area.clientWidth - width) / 2,
      y - (area.clientHeight - height) / 2,
    );
  }, [chosenId, x, y, width, height]);

  return (
    <section className={styles.diagram} aria-label="Diagram">
      <div className={styles.top}>
        <h2 className={styles.heading}>Diagram</h2>
        <Press onClick={onPicture}>Download picture</Press>
        {close}
      </div>
      <div ref={boxRef} className={styles.box}>
        <Drawing
          name="Diagram"
          label={`Diagram of ${title}. The table of steps above says the same in words.`}
          width={drawing.width}
          height={drawing.height}
          shapes={withRing(drawing, place)}
        />
      </div>
    </section>
  );
}
