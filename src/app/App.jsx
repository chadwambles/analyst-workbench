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

// Shown locally and on previews until it is ready for visitors. The live site
// shows the placeholder instead.
const StoryWriter = import.meta.env.SHOW_TEST_PAGES
  ? lazy(() => import('../tools/user-story-writer/index.jsx'))
  : null;
// The same tool, opened with sample stories in it.
const StorySample = import.meta.env.SHOW_TEST_PAGES
  ? lazy(() => import('../tools/user-story-writer/Sample.jsx'))
  : null;
const toolPages = { 'user-story-writer': StoryWriter };

function ToolPage({ tool }) {
  const Page = toolPages[tool.id];
  return Page ? <Page /> : <ToolPlaceholderPage name={tool.name} />;
}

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
              element={<ToolPage tool={tool} />}
            />
          ))}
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
