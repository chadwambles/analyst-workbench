import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import HomePage from './HomePage.jsx';
import NotFoundPage from './NotFoundPage.jsx';

// Local development only. The production build leaves this page out.
const DesignPage = import.meta.env.DEV
  ? lazy(() => import('./DesignPage.jsx'))
  : null;

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      {DesignPage && (
        <Route
          path="/design"
          element={
            <Suspense fallback={null}>
              <DesignPage />
            </Suspense>
          }
        />
      )}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
