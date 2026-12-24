import { FONT_SIZE, measureText, useFont } from '../../lib/drawing.js';
import { layOut, toShapes } from './diagram.js';
import styles from './Diagram.module.css';

const color = (name) => (name ? `var(--${name})` : 'none');
const toPoints = (points) => points.map((point) => point.join(',')).join(' ');

function Shape({ type, points, x, y, width, height, radius, ...shape }) {
  const paint = { fill: color(shape.fill), stroke: color(shape.line) };
  if (type === 'box') {
    return <rect {...{ x, y, width, height }} rx={radius} {...paint} />;
  }
  if (type === 'shape') return <polygon points={toPoints(points)} {...paint} />;
  if (type === 'line') {
    return <polyline points={toPoints(points)} className={styles.arrow} />;
  }
  return (
    <text
      x={x}
      y={y}
      textAnchor={shape.align}
      className={shape.isBold ? styles.bold : styles.text}
      fontSize={FONT_SIZE}
    >
      {shape.text}
    </text>
  );
}

// R5. Drawn from the list of steps alone. steps can be a moment behind the list,
// while the visitor types who does one of them. children: a button for it.
export default function Diagram({ title, steps, children }) {
  useFont(); // Draws again once the text can be measured.
  const drawing = layOut(steps, measureText);
  const { width, height } = drawing;
  return (
    <section className={styles.diagram} aria-label="Diagram">
      <h2 className={styles.heading}>Diagram</h2>
      {children}
      {/* The keyboard has to reach the box to scroll it. */}
      <div
        className={styles.scroll}
        role="group"
        aria-label="Diagram, scrolls"
        tabIndex={0}
      >
        <svg
          role="img"
          aria-label={`Diagram of ${title}. The table of steps above says the same in words.`}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
        >
          {toShapes(drawing).map((shape, index) => (
            <Shape key={index} {...shape} />
          ))}
        </svg>
      </div>
    </section>
  );
}
