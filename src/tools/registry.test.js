import { expect, test } from 'vitest';
import { toolPath, tools } from './registry.js';

test('lists nine tools', () => {
  expect(tools).toHaveLength(9);
});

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

test('all nine tools are available', () => {
  const available = tools.filter((tool) => tool.available);
  expect(available.map(toolPath)).toEqual([
    '/tools/user-story-writer',
    '/tools/test-case-generator',
    '/tools/traceability-matrix',
    '/tools/data-profile-queries',
    '/tools/prioritization-scorer',
    '/tools/stakeholder-map',
    '/tools/process-map',
    '/tools/kpi-cards',
    '/tools/readout-builder',
  ]);
});
