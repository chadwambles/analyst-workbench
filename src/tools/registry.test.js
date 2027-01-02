import { expect, test } from 'vitest';
import { inPreviews, toolPath, tools } from './registry.js';

test('every id is unique and safe to use in an address', () => {
  const ids = tools.map((tool) => tool.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
});

test('every tool has a name and a one-line description', () => {
  for (const { name, description } of tools) {
    expect(name).toBeTruthy();
    expect(description).toMatch(/^[A-Z][^\n]{20,90}[^.\s]$/);
  }
});

test('every tool is listed, in its place, and available', () => {
  // These wait for the product owner. Those with pages have them in previews only, and
  // the live site leaves out all but the CSV masker.
  const waiting = tools.filter(({ available }) => !available);
  expect(waiting.map(({ id }) => id)).toEqual([
    'csv-masker',
    'prompt-checker',
    'safe-to-paste',
    'answer-checker',
    'agent-instructions',
    'ai-fit',
    'ai-test-set',
    'ai-requirements',
    'ai-cost',
  ]);
  expect(inPreviews.map(({ id }) => id)).toEqual([
    'csv-masker',
    'prompt-checker',
    'safe-to-paste',
    'answer-checker',
    'agent-instructions',
    'ai-fit',
    'ai-test-set',
    'ai-requirements',
    'ai-cost',
  ]);
  expect(tools.map(toolPath)).toEqual([
    '/tools/user-story-writer',
    '/tools/test-case-generator',
    '/tools/traceability-matrix',
    '/tools/data-profile-queries',
    '/tools/prioritization-scorer',
    '/tools/stakeholder-map',
    '/tools/process-map',
    '/tools/kpi-cards',
    '/tools/readout-builder',
    '/tools/requirement-checker',
    '/tools/decision-table',
    '/tools/status-map',
    '/tools/access-matrix',
    '/tools/release-forecaster',
    '/tools/story-splitter',
    '/tools/csv-inspector',
    '/tools/field-mapping',
    '/tools/experiment-planner',
    '/tools/business-case',
    '/tools/interview-planner',
    '/tools/data-dictionary',
    '/tools/go-no-go',
    '/tools/risk-log',
    '/tools/raci-checker',
    '/tools/story-map',
    '/tools/outcome-roadmap',
    '/tools/release-notes',
    '/tools/survey-checker',
    '/tools/join-checker',
    '/tools/metric-tree',
    '/tools/chart-chooser',
    '/tools/data-request',
    '/tools/dashboard-planner',
    '/tools/bug-report',
    '/tools/finding-writer',
    '/tools/use-case-writer',
    '/tools/gap-analysis',
    '/tools/uat-planner',
    '/tools/vendor-scorecard',
    '/tools/assumption-tester',
    '/tools/capacity-planner',
    '/tools/backlog-health',
    '/tools/test-result-reader',
    '/tools/category-cleaner',
    '/tools/file-comparer',
    '/tools/timeline-builder',
    '/tools/csv-masker',
    '/tools/test-data-maker',
    '/tools/table-diagram',
    '/tools/window-function-builder',
    '/tools/query-checker',
    '/tools/sql-translator',
    '/tools/definition-of-done',
    '/tools/scope-line',
    '/tools/quality-requirements',
    '/tools/data-lineage',
    '/tools/formula-explainer',
    '/tools/formula-error',
    '/tools/lookup-builder',
    '/tools/conditional-formula',
    '/tools/column-fixer',
    '/tools/pivot-planner',
    '/tools/workbook-checker',
    '/tools/formula-converter',
    '/tools/prompt-checker',
    '/tools/safe-to-paste',
    '/tools/answer-checker',
    '/tools/agent-instructions',
    '/tools/ai-fit',
    '/tools/ai-test-set',
    '/tools/ai-requirements',
    '/tools/ai-cost',
  ]);
});
