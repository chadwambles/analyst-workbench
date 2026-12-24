import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { toolPath, tools } from '../tools/registry.js';
import HomePage from './HomePage.jsx';
import NotFoundPage from './NotFoundPage.jsx';
import Shell from './Shell.jsx';

// The page of every tool, its guide, and the tool with samples in it. A tool is
// only shown once it is available in the registry.
const files = import.meta.glob('../tools/*/{index,Guide,Sample}.jsx');
const toolRoutes = tools
  .filter((tool) => tool.available)
  .flatMap((tool) =>
    [
      ['index', ''],
      ['Guide', '/guide'],
      ['Sample', '/sample'],
    ].map(([file, end]) => ({
      path: `${toolPath(tool)}${end}`,
      Page: lazy(files[`../tools/${tool.id}/${file}.jsx`]),
    })),
  );

const GuidesPage = lazy(() => import('./GuidesPage.jsx'));
const TemplatesPage = lazy(() => import('./TemplatesPage.jsx'));
const AboutPage = lazy(() => import('./AboutPage.jsx'));

// Set in vite.config.js. The live site's build leaves these pages out.
const DesignPage = import.meta.env.SHOW_TEST_PAGES
  ? lazy(() => import('./test-pages/DesignPage.jsx'))
  : null;
const ComponentsPage = import.meta.env.SHOW_TEST_PAGES
  ? lazy(() => import('./test-pages/ComponentsPage.jsx'))
  : null;

const LayoutPage = import.meta.env.SHOW_TEST_PAGES
  ? lazy(() => import('./test-pages/LayoutPage.jsx'))
  : null;

const ManyToolsPage = import.meta.env.SHOW_TEST_PAGES
  ? lazy(() => import('./test-pages/ManyToolsPage.jsx'))
  : null;

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route element={<Shell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/guides" element={<GuidesPage />} />
          <Route path="/templates" element={<TemplatesPage />} />
          <Route path="/about" element={<AboutPage />} />
          {toolRoutes.map(({ path, Page }) => (
            <Route key={path} path={path} element={<Page />} />
          ))}
          {LayoutPage && <Route path="/layout" element={<LayoutPage />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        {DesignPage && <Route path="/design" element={<DesignPage />} />}
        {ManyToolsPage && (
          <Route path="/many-tools" element={<ManyToolsPage />} />
        )}
        {ComponentsPage && (
          <Route path="/components" element={<ComponentsPage />} />
        )}
      </Routes>
    </Suspense>
  );
}
