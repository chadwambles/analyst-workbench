import { describe, expect, test } from 'vitest';
import {
  firstWord,
  hasTaskVerb,
  namesText,
  startsWithVerb,
  wordCount,
} from './words.js';

describe('the first word', () => {
  test.each([
    ['Summarize it', 'summarize'],
    ['  - "Translate it"', 'translate'],
    ['12. Please, write it', 'write'],
    ['Don\u2019t guess', "don't"],
    ["Don't guess", "don't"],
    ['2027', ''],
    ['', ''],
  ])('of %j is %j', (text, word) => {
    expect(firstWord(text)).toBe(word);
  });
});

describe('R8: words that ask for something', () => {
  test.each([
    'Write a page',
    'Use a list',
    'do not guess',
    'I need a page',
    '  I want a page',
    '\n\tI need a page',
    'Don\u2019t guess',
  ])('%j does', (text) => {
    expect(startsWithVerb(text)).toBe(true);
  });

  test.each([
    'The page I need is long',
    'Today I want rest',
    'We do not know',
    'Sales went up',
    'I needed a page',
    '',
  ])('%j does not', (text) => {
    expect(startsWithVerb(text)).toBe(false);
  });
});

describe('R9: a verb with one or two wrong letters still counts', () => {
  test.each([
    ['as it is', 'tea, explain'],
    ['in capitals', 'EXPLAIN tea'],
    ['one letter less, with 6 left', 'Rewite the page'],
    ['one wrong letter', 'Explein the page'],
    ['one letter more', 'Explaiin the page'],
    ['two that changed places', 'Rewrtie the page'],
    ['the first two that changed places', 'Erwrite the page'],
    ['the last two that changed places', 'Explani the page'],
    ['two wrong in a verb of 8', 'Exdimate the costs'],
    ['two pairs that changed places', 'Setimaet the costs'],
    ['two letters less', 'Brnstorm the names'],
    ['two letters more', 'Troubleshooted it'],
  ])('%s', (_, text) => {
    expect(hasTaskVerb(text)).toBe(true);
  });

  test.each([
    ['nothing', ''],
    ['only digits', '2027'],
    ['no verb', 'A page on tea'],
    ['a short word that looks like a verb', 'We deign to agree'],
    ['two wrong in a verb of 7', 'Expleen the page'],
    ['one pair and one wrong in a verb of 7', 'Exlpaon the page'],
    ['two wrong in a word of 7', 'Estmato the costs'],
    ['one letter moved and one wrong', 'Expaxin the page'],
    ['one letter wrong and one moved', 'Expxlin the page'],
    ['three wrong in a long verb', 'Exdimote the costs'],
    ['two letters that stand apart', 'Nxplaie the page'],
  ])('%s does not', (_, text) => {
    expect(hasTaskVerb(text)).toBe(false);
  });
});

describe('the number of words', () => {
  test.each([
    ['', 0],
    ['  ', 0],
    ['- ... -', 0],
    ['tea', 1],
    ['  hot   tea\n\nnow ', 3],
    ['3 cups - or 4', 4],
  ])('of %j is %i', (text, count) => {
    expect(wordCount(text)).toBe(count);
  });
});

describe('R8: the text that an instruction names', () => {
  test.each([
    ['Summarize this report', 'report'],
    ['Summarize THIS REPORT', 'report'],
    ['Summarize the following sales report', 'report'],
    ['Summarize the report below', 'report'],
    ['Summarize the REPORT BELOW', 'report'],
    ['Use the email between the tags', 'email'],
    // No name for it.
    ['Use what stands below', ''],
    ['USE WHAT STANDS BELOW', ''],
    ['Summarize this', ''],
    ['  Summarize this in 3 lines', ''],
    ['\nsummarize this', ''],
    ['It is below average', ''],
  ])('%j names %j', (text, name) => {
    expect(namesText(text)).toBe(name);
  });

  test.each([
    'Write a page about tea',
    'Stay below 100 words',
    'Stay below a hundred words',
    'Write 3 lines, and this is why',
    '5 this',
  ])('%j names nothing', (text) => {
    expect(namesText(text)).toBeNull();
  });

  test.each([
    'Translate this text: "Sales went up"',
    'Translate this text:"Sales went up"',
    'Translate this text:  \u201cSales went up\u201d',
    'Translate this text: "Sales  went   up"',
    'Translate this text: "Is it a"',
    'Translate this text: "It was the best year"',
  ])('%j has its text with it', (text) => {
    expect(namesText(text)).toBeNull();
  });

  test.each([
    'Translate this text: "Sales"',
    'Translate this text: "Sales up"',
    'Translate this text: for "Sales went up" use French',
    'Translate this text: "Sales went up',
    'Translate this text: Sales went up "now"',
    'Translate this text "Sales went up"',
  ])('%j does not', (text) => {
    expect(namesText(text)).toBe('text');
  });
});
