import { expect, test } from 'vitest';
import {
  partsWithText,
  toMarkdownResult,
  toPlainResult,
} from './textResult.js';

const result = {
  title: 'Move the shop',
  parts: [
    { text: ' It is time. ' },
    { heading: 'Who', text: 'The baker ' },
    { heading: 'When', text: 'June 1' },
    { heading: 'Nobody', text: '  ' },
    { heading: 'What to do', steps: ['Pack ', '', 'Drive'] },
    { heading: 'What to take', items: ['The oven', 'The cat'] },
    { heading: 'Nothing', items: [] },
    { heading: 'Why', body: 'The roof leaks.' },
    { heading: 'How', text: 'By truck' },
  ],
};

test('without marks, for an email', () => {
  expect(toPlainResult(result)).toBe(`Move the shop

It is time.

Who: The baker
When: June 1

What to do
1. Pack
2. Drive

What to take
- The oven
- The cat

Why
The roof leaks.

How: By truck
`);
});

test('as Markdown, for a document', () => {
  expect(toMarkdownResult(result)).toBe(`# Move the shop

It is time.

- **Who:** The baker
- **When:** June 1

## What to do

1. Pack
2. Drive

## What to take

- The oven
- The cat

## Why

The roof leaks.

- **How:** By truck
`);
});

test("what was typed can't change the look of the document", () => {
  const typed = {
    title: 'New *orders*',
    parts: [{ heading: '_What_', items: ['# one'] }, { text: '<b>' }],
  };
  expect(toMarkdownResult(typed)).toBe(
    '# New \\*orders\\*\n\n## \\_What\\_\n\n- \\# one\n\n\\<b\\>\n',
  );
  expect(toPlainResult(typed)).toBe('New *orders*\n\n_What_\n- # one\n\n<b>\n');
});

test('a part with nothing in it is left out', () => {
  const none = [
    {},
    { heading: 'A', text: '' },
    { heading: 'B', items: [' '] },
    { heading: 'C', steps: [] },
    { heading: 'D', body: ' ' },
  ];
  expect(partsWithText({ parts: none })).toEqual([]);
  expect(toPlainResult({ title: 'Only this', parts: none })).toBe(
    'Only this\n',
  );
});
