import { Link } from 'react-router';
import styles from './Button.module.css';

// variant: primary, quiet (on white panels), white (on the page
// background) or highlight (on dark panels)
// to: an address on the site, for a link that looks like a button.
// once: the second half of a double click does nothing. For a button that comes
// up where the pressed one was, such as the next Delete, or Undo.
export default function Button({
  variant = 'primary',
  to,
  once = false,
  ...props
}) {
  const className = `${styles.button} ${styles[variant]}`;
  if (to) return <Link to={to} {...props} className={className} />;
  const { onClick } = props;
  return (
    <button
      type="button"
      {...props}
      className={className}
      onClick={once ? (event) => event.detail <= 1 && onClick(event) : onClick}
    />
  );
}
