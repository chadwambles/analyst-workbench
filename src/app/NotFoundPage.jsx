import { useEffect } from 'react';
import { Link } from 'react-router';
import { NOT_FOUND_TITLE } from './meta.js';

export default function NotFoundPage() {
  useEffect(() => {
    document.title = NOT_FOUND_TITLE;
  }, []);

  return (
    <main>
      <h1>Page not found</h1>
      <p>
        <Link to="/">Go to the home page</Link>
      </p>
    </main>
  );
}
