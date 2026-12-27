import { useEffect } from 'react';
import { Link } from 'react-router';
import Workspace from '../components/Workspace.jsx';
import styles from './ListPage.module.css';
import { NOT_FOUND_TITLE } from './meta.js';

export default function NotFoundPage() {
  useEffect(() => {
    document.title = NOT_FOUND_TITLE;
  }, []);

  return (
    <Workspace
      editor={
        <div className={styles.page}>
          <h1>Page not found</h1>
          <p>
            <Link to="/">Go to the home page</Link>
          </p>
        </div>
      }
    />
  );
}
