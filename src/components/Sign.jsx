import styles from './Sign.module.css';

const SHAPES = {
  check: <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />,
  dot: <circle cx="8" cy="8" r="3.5" />,
  found: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.75v4M8 11v.25" />
    </>
  ),
  more: <path d="M3 8h.01M8 8h.01M13 8h.01" strokeWidth="2.5" />,
  less: <path d="M3.5 8h9" />,
  plus: <path d="M8 3.5v9M3.5 8h9" />,
  arrow: <path d="M6 4l4 4-4 4" />,
};

// A small drawn sign in the color of the text beside it, which always says the same
// in words. name: check, dot, found, more, less, plus or arrow. isOpen: turns the arrow down.
export default function Sign({ name, isOpen = false }) {
  return (
    <svg
      className={`${styles.sign} ${isOpen ? styles.open : ''}`}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      {SHAPES[name]}
    </svg>
  );
}
