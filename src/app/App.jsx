import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { toolPath, tools } from '../tools/registry.js';
import HomePage from './HomePage.jsx';
import NotFoundPage from './NotFoundPage.jsx';
import Shell from './Shell.jsx';

// One for each tool that is available in the registry.
const toolPages = {
  'user-story-writer': lazy(
    () => import('../tools/user-story-writer/index.jsx'),
  ),
};

const StoryGuide = lazy(() => import('../tools/user-story-writer/Guide.jsx'));

const GuidesPage = lazy(() => import('./GuidesPage.jsx'));
const TemplatesPage = lazy(() => import('./TemplatesPage.jsx'));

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

// The story writer, opened with sample stories in it.
const StorySample = import.meta.env.SHOW_TEST_PAGES
  ? lazy(() => import('../tools/user-story-writer/Sample.jsx'))
  : null;

function ToolPage({ tool }) {
  const Page = toolPages[tool.id];
  return <Page />;
}

const availableTools = tools.filter((tool) => tool.available);

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route element={<Shell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/guides" element={<GuidesPage />} />
          <Route path="/templates" element={<TemplatesPage />} />
          {availableTools.map((tool) => (
            <Route
              key={tool.id}
              path={toolPath(tool)}
              element={<ToolPage tool={tool} />}
            />
          ))}
          <Route
            path="/tools/user-story-writer/guide"
            element={<StoryGuide />}
          />
          {StorySample && (
            <Route
              path="/tools/user-story-writer/sample"
              element={<StorySample />}
            />
          )}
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
