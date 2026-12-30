import styles from './FormulaPart.module.css';

// A part of a formula that a press marks in the formula. See useFormulaMark.js.
export default function FormulaPart({
  number,
  code,
  isMarked,
  onPress,
  ...rest
}) {
  return (
    <button
      type="button"
      className={styles.part}
      aria-pressed={isMarked}
      onClick={onPress}
      {...rest}
    >
      <span className={styles.number}>
        <span className={styles.unseen}>Step </span>
        {number}
      </span>{' '}
      <code className={styles.code}>{code}</code>
    </button>
  );
}
