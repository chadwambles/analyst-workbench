import styles from './Button.module.css';

// variant: primary, quiet (on white panels), white (on the page
// background) or highlight (on dark panels)
export default function Button({ variant = 'primary', ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`${styles.button} ${styles[variant]}`}
    />
  );
}
