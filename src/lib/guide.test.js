import { expect, test } from 'vitest';
import { headingId, readGuide, readInline } from './guide.js';

test('a guide is read in order', () => {
  const file =
    '# Title\n\nOne\ntwo.\n\n## A part\nText:\n\n- a\n- b\n  more\n\nEnd.\n';
  const blocks = [
    { type: 'title', text: 'Title' },
    { type: 'text', text: 'One two.' },
    { type: 'heading', text: 'A part' },
    { type: 'text', text: 'Text:' },
    { type: 'list', items: ['a', 'b more'] },
    { type: 'text', text: 'End.' },
  ];
  expect(readGuide(file)).toEqual(blocks);
  expect(readGuide(file.replaceAll('\n', '\r\n'))).toEqual(blocks);
});

test('bold words and links are found in a line', () => {
  expect(readInline('**It allows:** see [Help](https://a.b/c) now')).toEqual([
    { text: 'It allows:', bold: true },
    { text: ' see ' },
    { text: 'Help', href: 'https://a.b/c' },
    { text: ' now' },
  ]);
  expect(readInline('plain')).toEqual([{ text: 'plain' }]);
});

test('headings get an address', () => {
  expect(headingId('How to add a skill')).toBe('how-to-add-a-skill');
  expect(headingId('Ready?')).toBe('ready');
});

test('a list with numbers is a list of steps', () => {
  expect(
    readGuide(
      'Do this:\n\n1. **Read** it.\n2. Ask\nwhy.\n10. Stop.\n\nIn 2027. Done',
    ),
  ).toEqual([
    { type: 'text', text: 'Do this:' },
    { type: 'steps', items: ['**Read** it.', 'Ask why.', 'Stop.'] },
    { type: 'text', text: 'In 2027. Done' },
  ]);
});
