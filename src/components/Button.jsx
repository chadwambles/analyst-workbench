import styles from './Button.module.css';

// variant: primary, quiet, or highlight (for dark panels)
export default function Button({ variant = 'primary', ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`${styles.button} ${styles[variant]}`}
    />
  );
}
