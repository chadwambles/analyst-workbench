import { expect, test } from 'vitest';
import { readGuide } from '../lib/guide.js';
import { tools } from './registry.js';
import { resources } from './resources.js';

test('every available tool is on the Guides and Templates pages', () => {
  const available = tools.filter((tool) => tool.available);
  expect(resources.map(({ toolId }) => toolId)).toEqual(
    available.map(({ id }) => id),
  );
});

test.each(resources)('$toolId has a guide and a template', (resource) => {
  const { toolName, guide, template } = resource;
  expect(toolName).toBeTruthy();
  expect(readGuide(guide)[0].type).toBe('title');
  expect(template.name).toBeTruthy();
  expect(template.format).toBeTruthy();
  expect(template.href).toMatch(/^data:/);
  expect(template.fileName).toMatch(/^[a-z-]+\.[a-z]+$/);
});
