import { lazy, Suspense } from 'react';
import { Navigate, useLocation, useParams } from 'react-router';
import { tools } from '../../../tools/registry.js';
import { screens, TODAY } from './names.js';
import styles from './LookPage.module.css';

const PAGES = {
  page: lazy(() => import('./page/index.jsx')),
  unfold: lazy(() => import('./unfold/index.jsx')),
  side: lazy(() => import('./side/index.jsx')),
};

// One screen in one look. "Today" is the real page.
export default function LookPage() {
  const { look, screen } = useParams();
  const { search } = useLocation();
  const isScreen = screens.some(({ id }) => id === screen);
  const isTool = tools.some(({ id, available }) => available && id === screen);
  if (look === 'today' && (isScreen || isTool)) {
    // So that the bar is still there after a refresh.
    const query = new URLSearchParams(search);
    query.set('look', 'today');
    const path = TODAY[screen] ?? `/tools/${screen}`;
    return <Navigate to={`${path}?${query}`} replace />;
  }
  const Page = PAGES[look];
  if (Page && isScreen)
    return (
      <div className={styles.whole}>
        <Suspense fallback={null}>
          <Page key={screen} screen={screen} />
        </Suspense>
      </div>
    );
  return (
    <main className={styles.missing}>
      <h1>
        {tools.find(({ id }) => id === screen)?.name ?? 'This page'} isn&apos;t
        in the trial
      </h1>
      <p>
        Only the home page, risk log, vendor scorecard and process map have the
        new looks. Choose one of them above.
      </p>
    </main>
  );
}
