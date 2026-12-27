import styles from './Press.module.css';

// A button that is only text. isFilled: for the one that is the next step.
export default function Press({ isFilled = false, className = '', ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`${styles.press} ${isFilled ? styles.filled : ''} ${className}`}
    />
  );
}
