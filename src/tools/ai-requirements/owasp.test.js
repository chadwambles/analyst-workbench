import { describe, expect, test } from 'vitest';
import { nameOf, OLDER, OWASP } from './owasp.js';
import { TOPICS } from './topics.js';

// Code, name, our question, and the topic that asks the same, from R9.
const RISKS = [
  [
    'LLM01:2026',
    'Prompt Injection',
    'Which texts does it read that somebody else wrote, and what is the most that an order hidden in one could make it do?',
    'trick',
  ],
  [
    'LLM02:2026',
    'Sensitive Information Disclosure',
    'Which private or secret things can it get at, and who could see them in an answer or in a log?',
    '',
  ],
  [
    'LLM03:2026',
    'Excessive Agency',
    "What can it change, send or delete by itself, and which of those doesn't it need?",
    'alone',
  ],
  [
    'LLM04:2026',
    'Supply Chain',
    'Who makes the model and the other parts, why do you trust them, and how do you hear that one has changed or has a problem?',
    '',
  ],
  [
    'LLM05:2026',
    'Data and Model Poisoning',
    'Who can add to or change what it learns from or looks things up in, and who would notice something planted there?',
    '',
  ],
  [
    'LLM06:2026',
    'Unbounded Consumption',
    'What stops one person, or a loop, from using so much that it gets very expensive or stops for everybody?',
    '',
  ],
  [
    'LLM07:2026',
    'Misinformation',
    'What happens when a wrong answer sounds right and somebody, or another system, acts on it?',
    'wrong',
  ],
  [
    'LLM08:2026',
    'Hidden Context Exposure',
    'If everybody could read its hidden instructions tomorrow, and everything else that it is given, what would go wrong?',
    '',
  ],
  [
    'LLM09:2026',
    'Vector and Embedding Weaknesses',
    'When it searches your documents, can somebody get an answer from one that they may not open, or change what it finds by adding one?',
    '',
  ],
  [
    'LLM10:2026',
    'Improper Output Handling',
    'Where does its answer go next, and what checks it before a page, a database or a program uses it?',
    '',
  ],
];

// The list of 2025 as OWASP published it. These names are not in the spec.
const OLD = [
  ['LLM01:2025', 'Prompt Injection'],
  ['LLM02:2025', 'Sensitive Information Disclosure'],
  ['LLM03:2025', 'Supply Chain'],
  ['LLM04:2025', 'Data and Model Poisoning'],
  ['LLM05:2025', 'Improper Output Handling'],
  ['LLM06:2025', 'Excessive Agency'],
  ['LLM07:2025', 'System Prompt Leakage'],
  ['LLM08:2025', 'Vector and Embedding Weaknesses'],
  ['LLM09:2025', 'Misinformation'],
  ['LLM10:2025', 'Unbounded Consumption'],
];

const isDay = (text) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  new Date(`${text}T00:00:00Z`).toISOString().startsWith(text);

describe('AC-9, AC-10: where the list is from', () => {
  test('AC-9: it has its name and its year', () => {
    expect(OWASP.name).toContain('OWASP Top 10 for LLM Applications');
    expect(String(OWASP.year)).toBe('2026');
  });

  test('AC-10: it has the address of the list', () => {
    expect(OWASP.address).toBe(
      'https://genai.owasp.org/top-10-for-llm-applications-2026/',
    );
  });

  test('AC-10: it has the day it was read, and the day to look again', () => {
    expect(isDay(OWASP.read)).toBe(true);
    expect(isDay(OWASP.lookAgain)).toBe(true);
  });

  test('AC-10: the day to look again is a year later', () => {
    const year = Number(OWASP.read.slice(0, 4)) + 1;
    expect(OWASP.lookAgain).toBe(`${year}${OWASP.read.slice(4)}`);
  });

  test('AC-10: every code has the year of its list', () => {
    for (const { code } of OWASP.risks) expect(code).toMatch(/^LLM\d\d:2026$/);
    for (const { code } of OLDER) expect(code).toMatch(/^LLM\d\d:2025$/);
  });

  test('R9: the credit has the words of the spec', () => {
    expect(OWASP.credit).toBe(
      'Codes and names from the OWASP Top 10 for LLM Applications 2026, by the OWASP GenAI Security Project, CC BY-SA 4.0. The questions are ours. OWASP has not checked or approved this tool.',
    );
  });
});

describe('AC-9: the risks', () => {
  test('AC-9: there are ten, in the order of the list', () => {
    expect(OWASP.risks.map(({ code }) => code)).toEqual(
      RISKS.map(([code]) => code),
    );
  });

  test.each(RISKS)('AC-9: %s %s', (code, name, question, topic) => {
    expect(OWASP.risks.find((risk) => risk.code === code)).toMatchObject({
      name,
      question,
      topic,
    });
  });

  test('R9: a topic that asks the same is one of the 13', () => {
    const ids = ['', ...TOPICS.map(({ id }) => id)];
    for (const { topic } of OWASP.risks) expect(ids).toContain(topic);
  });
});

describe('AC-11: the list of 2025', () => {
  test('AC-11: it has the ten codes and names', () => {
    expect(OLDER.map(({ code, name }) => [code, name])).toEqual(OLD);
  });

  test.each([...RISKS, ...OLD])('AC-11: the name of %s is %s', (code, name) => {
    expect(nameOf(code)).toBe(name);
  });

  test.each(['', 'LLM01', 'LLM11:2026', 'LLM01:2024', 'constructor'])(
    'R12: "%s" is in neither list',
    (code) => {
      expect(nameOf(code)).toBe('');
    },
  );
});
