import { FONT_SIZE } from '../lib/drawing.js';
import styles from './Drawing.module.css';

const color = (name) => (name ? `var(--${name})` : 'none');
const toPoints = (points) => points.map((point) => point.join(',')).join(' ');
const attributes = (data = {}) =>
  Object.fromEntries(
    Object.entries(data).map(([name, value]) => [`data-${name}`, value]),
  );

function Shape({ type, points, x, y, width, height, radius, data, ...shape }) {
  const paint = { fill: color(shape.fill), stroke: color(shape.line) };
  const own = attributes(data);
  if (type === 'group') return <g {...own}>{listShapes(shape.shapes)}</g>;
  if (type === 'box') {
    return (
      <rect
        {...{ x, y, width, height }}
        rx={radius}
        strokeWidth={shape.thick}
        {...paint}
        {...own}
      />
    );
  }
  if (type === 'dot') {
    return <circle cx={x} cy={y} r={radius} {...paint} {...own} />;
  }
  if (type === 'shape') return <polygon points={toPoints(points)} {...paint} />;
  if (type === 'line') {
    return (
      <polyline points={toPoints(points)} className={styles.arrow} {...own} />
    );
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

const listShapes = (shapes) =>
  shapes.map((shape, index) => <Shape key={index} {...shape} />);

// The drawing by itself, for a small one that always fits. label: what it says to
// somebody who can't see it. shapes: see lib/drawing.js.
export function Picture({ label, width, height, shapes }) {
  return (
    <svg
      role="img"
      aria-label={label}
      className={styles.picture}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      {listShapes(shapes)}
    </svg>
  );
}

// A drawing on the screen, in a box that scrolls. name: what the box is.
export default function Drawing({ name, ...picture }) {
  return (
    // The keyboard has to reach the box to scroll it.
    <div
      className={styles.scroll}
      role="group"
      aria-label={`${name}, scrolls`}
      tabIndex={0}
    >
      <Picture {...picture} />
    </div>
  );
}
