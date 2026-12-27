import { Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { openTools } from '../tools/open.js';
import { toolPath } from '../tools/registry.js';
import HomePage from './HomePage.jsx';
import NotFoundPage from './NotFoundPage.jsx';
import { page } from './page.js';
import Shell from './Shell.jsx';

// The page of every tool, its guide, and the tool with samples in it. A tool is
// only shown once it is available in the registry.
const files = import.meta.glob('../tools/*/{index,Guide,Sample}.jsx');
const toolRoutes = openTools.flatMap((tool) =>
  [
    ['index', ''],
    ['Guide', '/guide'],
    ['Sample', '/sample'],
  ].map(([file, end]) => ({
    path: `${toolPath(tool)}${end}`,
    Page: page(files[`../tools/${tool.id}/${file}.jsx`]),
  })),
);

const YourWorkPage = page(async () => {
  const { describe } = await import('./described.js');
  const [file] = await Promise.all([import('./YourWorkPage.jsx'), describe()]);
  return file;
});
const GuidesPage = page(() => import('./GuidesPage.jsx'));
const TemplatesPage = page(() => import('./TemplatesPage.jsx'));
const AboutPage = page(() => import('./AboutPage.jsx'));

// Set in vite.config.js. The live site's build leaves these pages out.
const DesignPage = import.meta.env.SHOW_TEST_PAGES
  ? page(() => import('./test-pages/DesignPage.jsx'))
  : null;
const ComponentsPage = import.meta.env.SHOW_TEST_PAGES
  ? page(() => import('./test-pages/ComponentsPage.jsx'))
  : null;

const LayoutPage = import.meta.env.SHOW_TEST_PAGES
  ? page(() => import('./test-pages/LayoutPage.jsx'))
  : null;

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route element={<Shell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/your-work" element={<YourWorkPage />} />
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
        {ComponentsPage && (
          <Route path="/components" element={<ComponentsPage />} />
        )}
      </Routes>
    </Suspense>
  );
}
