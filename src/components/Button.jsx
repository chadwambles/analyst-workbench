import { Link } from 'react-router';
import styles from './Button.module.css';

// variant: primary, quiet (on white panels), white (on the page
// background) or highlight (on dark panels)
// to: an address on the site, for a link that looks like a button.
export default function Button({ variant = 'primary', to, ...props }) {
  const className = `${styles.button} ${styles[variant]}`;
  if (to) return <Link to={to} {...props} className={className} />;
  return <button type="button" {...props} className={className} />;
}
