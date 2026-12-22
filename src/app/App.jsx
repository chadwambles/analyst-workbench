import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { toolPath, tools } from '../tools/registry.js';
import HomePage from './HomePage.jsx';
import NotFoundPage from './NotFoundPage.jsx';
import Shell from './Shell.jsx';
import ToolPlaceholderPage from './ToolPlaceholderPage.jsx';

// Set in vite.config.js. The live site's build leaves these pages out.
const DesignPage = import.meta.env.SHOW_TEST_PAGES
  ? lazy(() => import('./DesignPage.jsx'))
  : null;
const ComponentsPage = import.meta.env.SHOW_TEST_PAGES
  ? lazy(() => import('./ComponentsPage.jsx'))
  : null;

const LayoutPage = import.meta.env.SHOW_TEST_PAGES
  ? lazy(() => import('./LayoutPage.jsx'))
  : null;

const availableTools = tools.filter((tool) => tool.available);

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route element={<Shell />}>
          <Route path="/" element={<HomePage />} />
          {availableTools.map((tool) => (
            <Route
              key={tool.id}
              path={toolPath(tool)}
              element={<ToolPlaceholderPage name={tool.name} />}
            />
          ))}
          {LayoutPage && <Route path="/layout" element={<LayoutPage />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        {DesignPage && <Route path="/design" element={<DesignPage />} />}
        {ComponentsPage && (
          <Route path="/components" element={<ComponentsPage />} />
        )}
      </Routes>
    </Suspense>
  );
}
