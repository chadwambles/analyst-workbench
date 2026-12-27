import { useEffect, useRef } from 'react';
import Drawing from '../../components/Drawing.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { measureText, useFont } from '../../lib/drawing.js';
import { layOut, toShapes } from './diagram.js';
import styles from './Diagram.module.css';

const AROUND = 4;

// The step at this place, with a ring behind it. The start comes before the first.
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
    radius: 6,
    fill: 'pick',
    line: 'accent',
    thick: 2,
  });
}

// R5. Drawn from the list of steps alone. steps can be a moment behind the list,
// while the visitor types who does one of them. isBeside: it is next to the steps.
// chosenId: the step that the visitor is in, which gets a ring there and is scrolled
// into view. actions: a button for it.
export default function Diagram({ title, steps, isBeside, chosenId, actions }) {
  useFont(); // Draws again once the text can be measured.
  const boxRef = useRef(null);
  const drawing = layOut(steps, measureText);
  const place = isBeside ? steps.findIndex(({ id }) => id === chosenId) : -1;
  const { x, y, width, height } = drawing.boxes[place + 1] ?? {};

  useEffect(() => {
    if (place < 0) return;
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
  }, [place, x, y, width, height]);

  return (
    <ResultBox heading="Diagram" actions={actions}>
      <div ref={boxRef} className={isBeside ? styles.beside : undefined}>
        <Drawing
          name="Diagram"
          label={`Diagram of ${title}. The table of steps above says the same in words.`}
          width={drawing.width}
          height={drawing.height}
          shapes={withRing(drawing, place)}
        />
      </div>
    </ResultBox>
  );
}
