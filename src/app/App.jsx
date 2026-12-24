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
  'test-case-generator': lazy(
    () => import('../tools/test-case-generator/index.jsx'),
  ),
  'traceability-matrix': lazy(
    () => import('../tools/traceability-matrix/index.jsx'),
  ),
  'data-profile-queries': lazy(
    () => import('../tools/data-profile-queries/index.jsx'),
  ),
  'prioritization-scorer': lazy(
    () => import('../tools/prioritization-scorer/index.jsx'),
  ),
  'stakeholder-map': lazy(() => import('../tools/stakeholder-map/index.jsx')),
  'process-map': lazy(() => import('../tools/process-map/index.jsx')),
  'kpi-cards': lazy(() => import('../tools/kpi-cards/index.jsx')),
  'readout-builder': lazy(() => import('../tools/readout-builder/index.jsx')),
};

const StoryGuide = lazy(() => import('../tools/user-story-writer/Guide.jsx'));
// The story writer, opened with sample stories in it.
const StorySample = lazy(() => import('../tools/user-story-writer/Sample.jsx'));

const TestSetsGuide = lazy(
  () => import('../tools/test-case-generator/Guide.jsx'),
);
// The test case generator, opened with sample test sets in it.
const TestSetsSample = lazy(
  () => import('../tools/test-case-generator/Sample.jsx'),
);

const MatrixGuide = lazy(
  () => import('../tools/traceability-matrix/Guide.jsx'),
);
// The traceability matrix, opened with sample matrices in it.
const MatrixSample = lazy(
  () => import('../tools/traceability-matrix/Sample.jsx'),
);

const DataProfileGuide = lazy(
  () => import('../tools/data-profile-queries/Guide.jsx'),
);
// Data profile queries, opened with sample tables in it.
const DataProfileSample = lazy(
  () => import('../tools/data-profile-queries/Sample.jsx'),
);

const PrioritizationGuide = lazy(
  () => import('../tools/prioritization-scorer/Guide.jsx'),
);
// The prioritization scorer, opened with sample rankings in it.
const PrioritizationSample = lazy(
  () => import('../tools/prioritization-scorer/Sample.jsx'),
);

const MapGuide = lazy(() => import('../tools/stakeholder-map/Guide.jsx'));
// The stakeholder map, opened with sample maps in it.
const MapSample = lazy(() => import('../tools/stakeholder-map/Sample.jsx'));

const ProcessGuide = lazy(() => import('../tools/process-map/Guide.jsx'));
// The process map, opened with sample maps in it.
const ProcessSample = lazy(() => import('../tools/process-map/Sample.jsx'));

const KpiGuide = lazy(() => import('../tools/kpi-cards/Guide.jsx'));
// The KPI cards, opened with sample cards in them.
const KpiSample = lazy(() => import('../tools/kpi-cards/Sample.jsx'));

const ReadoutGuide = lazy(() => import('../tools/readout-builder/Guide.jsx'));
// The readout builder, opened with sample readouts in it.
const ReadoutSample = lazy(() => import('../tools/readout-builder/Sample.jsx'));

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
          <Route path="/about" element={<AboutPage />} />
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
          <Route
            path="/tools/user-story-writer/sample"
            element={<StorySample />}
          />
          <Route
            path="/tools/test-case-generator/guide"
            element={<TestSetsGuide />}
          />
          <Route
            path="/tools/test-case-generator/sample"
            element={<TestSetsSample />}
          />
          <Route
            path="/tools/traceability-matrix/guide"
            element={<MatrixGuide />}
          />
          <Route
            path="/tools/traceability-matrix/sample"
            element={<MatrixSample />}
          />
          <Route
            path="/tools/data-profile-queries/guide"
            element={<DataProfileGuide />}
          />
          <Route
            path="/tools/data-profile-queries/sample"
            element={<DataProfileSample />}
          />
          <Route
            path="/tools/prioritization-scorer/guide"
            element={<PrioritizationGuide />}
          />
          <Route
            path="/tools/prioritization-scorer/sample"
            element={<PrioritizationSample />}
          />
          <Route path="/tools/stakeholder-map/guide" element={<MapGuide />} />
          <Route path="/tools/stakeholder-map/sample" element={<MapSample />} />
          <Route path="/tools/process-map/guide" element={<ProcessGuide />} />
          <Route path="/tools/process-map/sample" element={<ProcessSample />} />
          <Route path="/tools/kpi-cards/guide" element={<KpiGuide />} />
          <Route path="/tools/kpi-cards/sample" element={<KpiSample />} />
          <Route
            path="/tools/readout-builder/guide"
            element={<ReadoutGuide />}
          />
          <Route
            path="/tools/readout-builder/sample"
            element={<ReadoutSample />}
          />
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
