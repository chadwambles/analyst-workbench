import { Link } from 'react-router';
import styles from './Press.module.css';

// Every button of this look: plain words. filled: the one next step.
// once: the second half of a double click does nothing.
export default function Press({
  filled,
  once,
  to,
  className = '',
  onClick,
  ...props
}) {
  const look = `${styles.press} ${filled ? styles.filled : ''} ${className}`;
  if (to) return <Link to={to} {...props} className={look} />;
  return (
    <button
      type="button"
      {...props}
      className={look}
      onClick={once ? (event) => event.detail <= 1 && onClick(event) : onClick}
    />
  );
}
