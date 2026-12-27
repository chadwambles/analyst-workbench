import { lazy, Suspense } from 'react';
import { Link, Routes, Route, useParams, useSearchParams } from 'react-router';
import { tools } from '../../../tools/registry.js';
import Shell from '../../Shell.jsx';
import HomePage from '../../HomePage.jsx';
import ProcessMapSample from '../../../tools/process-map/Sample.jsx';
import RiskLogSample from '../../../tools/risk-log/Sample.jsx';
import VendorScorecardSample from '../../../tools/vendor-scorecard/Sample.jsx';
import { looks, lookPath, screens } from './names.js';
import styles from './LookPage.module.css';

const PAGES = {
  page: lazy(() => import('./page/index.jsx')),
  unfold: lazy(() => import('./unfold/index.jsx')),
  side: lazy(() => import('./side/index.jsx')),
};

// The site as it is now, on its own addresses, so it can't tell the difference.
const TODAY = {
  home: '/',
  'risk-log': '/tools/risk-log/sample',
  'vendor-scorecard': '/tools/vendor-scorecard/sample',
  'process-map': '/tools/process-map/sample',
};

function Today({ screen }) {
  return (
    <Routes location={TODAY[screen]}>
      <Route element={<Shell />}>
        <Route path="/" element={<HomePage />} />
        <Route path={TODAY['risk-log']} element={<RiskLogSample />} />
        <Route
          path={TODAY['vendor-scorecard']}
          element={<VendorScorecardSample />}
        />
        <Route path={TODAY['process-map']} element={<ProcessMapSample />} />
      </Route>
    </Routes>
  );
}

function Bar({ look, screen }) {
  const choices = (list, current, toPath) =>
    list.map(({ id, name }) => (
      <Link
        key={id}
        to={toPath(id)}
        className={styles.choice}
        aria-current={id === current ? 'page' : undefined}
      >
        {name}
      </Link>
    ));
  return (
    <div className={styles.bar} data-not-counted>
      <nav className={styles.group} aria-label="Look">
        {choices(looks, look, (id) => lookPath(id, screen))}
      </nav>
      <nav className={styles.group} aria-label="Screen">
        {choices(screens, screen, (id) => lookPath(look, id))}
      </nav>
      <div className={styles.group}>
        <button
          type="button"
          className={`${styles.choice} ${styles.phone}`}
          onClick={() =>
            window.open(
              window.location.href,
              'looks-phone',
              'popup,width=390,height=844',
            )
          }
        >
          Open at phone width
        </button>
        <Link to="/looks" className={styles.choice}>
          Compare them
        </Link>
      </div>
    </div>
  );
}

// One screen in one look. Without the bar with ?bar=off, for counts and pictures.
export default function LookPage() {
  const { look, screen } = useParams();
  const [params] = useSearchParams();
  const found = looks.some(({ id }) => id === look);
  const isScreen = screens.some(({ id }) => id === screen);
  const Page = PAGES[look];
  return (
    <>
      {params.get('bar') !== 'off' && <Bar look={look} screen={screen} />}
      {found && isScreen && !Page && <Today key={screen} screen={screen} />}
      {found && isScreen && Page && (
        <div className={styles.whole}>
          <Suspense fallback={null}>
            <Page key={screen} screen={screen} />
          </Suspense>
        </div>
      )}
      {(!found || !isScreen) && (
        <main className={styles.missing}>
          <h1>
            {tools.find(({ id }) => id === screen)?.name ?? 'This page'}{' '}
            isn&apos;t in the trial
          </h1>
          <p>
            Only the home page, risk log, vendor scorecard and process map have
            the new looks. Choose one of them above.
          </p>
        </main>
      )}
    </>
  );
}
