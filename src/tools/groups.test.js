import { expect, test } from 'vitest';
import { groups, inGroups, tools } from './registry.js';

const ids = tools.map(({ id }) => id);

test('every tool is in one group, and every group has only tools', () => {
  const placed = groups.flatMap((group) => group.tools);
  expect(placed.toSorted()).toEqual(ids.toSorted());
});

test('every group has an id and a name of its own', () => {
  for (const part of ['id', 'name']) {
    const all = groups.map((group) => group[part]);
    expect(all.every(Boolean)).toBe(true);
    expect(new Set(all).size).toBe(all.length);
  }
});

test('the groups and their tools are in the order of the plan', () => {
  expect(groups.map(({ name, tools: own }) => [name, own])).toEqual([
    [
      'Stories and tests',
      [
        'user-story-writer',
        'requirement-checker',
        'story-splitter',
        'story-map',
        'test-case-generator',
        'traceability-matrix',
        'bug-report',
        'use-case-writer',
        'uat-planner',
        'backlog-health',
        'definition-of-done',
        'quality-requirements',
      ],
    ],
    [
      'Rules and processes',
      [
        'process-map',
        'decision-table',
        'status-map',
        'access-matrix',
        'raci-checker',
        'gap-analysis',
      ],
    ],
    [
      'Planning',
      [
        'prioritization-scorer',
        'business-case',
        'outcome-roadmap',
        'timeline-builder',
        'release-forecaster',
        'risk-log',
        'go-no-go',
        'vendor-scorecard',
        'assumption-tester',
        'capacity-planner',
        'scope-line',
      ],
    ],
    [
      'Data files',
      [
        'csv-inspector',
        'data-dictionary',
        'field-mapping',
        'category-cleaner',
        'file-comparer',
        'csv-masker',
        'test-data-maker',
        'data-lineage',
      ],
    ],
    [
      'SQL',
      [
        'data-profile-queries',
        'join-checker',
        'table-diagram',
        'window-function-builder',
        'query-checker',
        'sql-translator',
      ],
    ],
    [
      'Spreadsheets',
      [
        'formula-explainer',
        'formula-error',
        'lookup-builder',
        'conditional-formula',
        'column-fixer',
        'pivot-planner',
        'workbook-checker',
        'formula-converter',
      ],
    ],
    [
      'Working with AI',
      [
        'prompt-checker',
        'safe-to-paste',
        'answer-checker',
        'agent-instructions',
        'ai-fit',
        'ai-test-set',
        'ai-requirements',
        'ai-cost',
      ],
    ],
    [
      'Measuring',
      [
        'kpi-cards',
        'metric-tree',
        'experiment-planner',
        'chart-chooser',
        'test-result-reader',
      ],
    ],
    [
      'People and updates',
      [
        'stakeholder-map',
        'interview-planner',
        'survey-checker',
        'readout-builder',
        'release-notes',
        'data-request',
        'dashboard-planner',
        'finding-writer',
      ],
    ],
  ]);
});

test('anything about the tools can be put in the groups', () => {
  const guides = [
    { toolId: 'story-map', words: 'Map' },
    { toolId: 'user-story-writer', words: 'Story' },
    { toolId: 'kpi-cards', words: 'Card' },
  ];
  expect(
    inGroups(guides, ({ toolId }) => toolId).map(({ name, items }) => [
      name,
      items.map(({ words }) => words),
    ]),
  ).toEqual([
    ['Stories and tests', ['Story', 'Map']],
    ['Measuring', ['Card']],
  ]);
});
