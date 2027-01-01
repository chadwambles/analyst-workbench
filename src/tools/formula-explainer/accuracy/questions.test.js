// What a test can check of the questions in this folder: whether the formula can be
// read, the place of a problem, the order of the functions, the unknown ones and the
// traps. What the words have to say is read by formula-checker.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { explain } from '../explain.js';
import { findTraps, TRAPS } from '../traps.js';

const questions = ['open.json', 'closed.json'].flatMap((name) => {
  const all = JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
  return (all.questions ?? all).map((one) => [one.id, one.formula, one]);
});

test.each(questions)('%s: %s', (_, formula, question) => {
  const { problem, steps, unknown } = explain(formula, question);
  if (!question.reads) {
    expect(problem.at + 1).toBe(question.problemAt);
    return;
  }
  expect(problem).toBeNull();
  // Signs are steps too, but the questions only list the functions.
  expect(
    steps.map(({ name }) => name).filter((name) => /^[A-Z]/.test(name)),
  ).toEqual(question.order);
  expect(unknown.map(({ name }) => name)).toEqual(question.unknown);
  const found = findTraps(formula, question)
    .filter(({ id }) => id !== 'unknown')
    .map(({ id, part }) => [TRAPS.findIndex((one) => one.id === id) + 1, part]);
  const inOrder = (list) => list.map((one) => one.join(' ')).toSorted();
  expect(inOrder(found)).toEqual(inOrder(question.traps));
});
