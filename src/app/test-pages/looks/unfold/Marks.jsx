import parts from './parts.module.css';

// Points right while closed, and down while open.
export const Arrow = ({ isOpen }) => (
  <svg
    className={parts.arrow}
    data-open={isOpen || undefined}
    width="12"
    height="12"
    viewBox="0 0 12 12"
    aria-hidden="true"
  >
    <path
      d="M4.5 2.5 8 6 4.5 9.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    />
  </svg>
);

// A check mark, or a hollow dot for what isn't finished. The words are beside it.
export const StatusMark = ({ ready }) => (
  <svg
    className={parts.mark}
    width="12"
    height="12"
    viewBox="0 0 12 12"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
  >
    {ready ? <path d="M2 6.5 4.8 9 10 3" /> : <circle cx="6" cy="6" r="3.5" />}
  </svg>
);
