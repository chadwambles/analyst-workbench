import { useId, useSyncExternalStore } from 'react';
import styles from './TellMissing.module.css';

// The same for every visitor and on every page. Nothing from anyone's work, and not
// where they were. The form is in .github/ISSUE_TEMPLATE.
const ADDRESS =
  'https://github.com/chadwambles/analyst-workbench/issues/new?template=missing.yml';

const listen = (call) => {
  window.addEventListener('online', call);
  window.addEventListener('offline', call);
  return () => {
    window.removeEventListener('online', call);
    window.removeEventListener('offline', call);
  };
};
const isOnline = () => navigator.onLine;

// A way to say what the site doesn't have.
export default function TellMissing() {
  const id = useId();
  const hasInternet = useSyncExternalStore(listen, isOnline);
  return (
    <div>
      <a
        href={ADDRESS}
        target="_blank"
        // GitHub isn't told which page this was.
        rel="noreferrer"
        className={styles.link}
        aria-describedby={id}
      >
        Tell me what&apos;s missing
      </a>
      <p id={id} className={styles.about}>
        {!hasInternet &&
          'This needs the internet, and there is none right now. '}
        Opens GitHub. You need an account there, and everyone can read what you
        write, so leave out anything from your work.
      </p>
    </div>
  );
}
