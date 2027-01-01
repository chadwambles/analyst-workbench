import { describe, expect, it } from 'vitest';
import { addTo } from './add.js';
import { cut, isEnglish } from './cut.js';
import { findingsIn } from './findings.js';
import { wasFound } from './logic.js';

// What a second reader of the code found: prompts that got an untrue warning, or worse.
const ids = (prompt) =>
  findingsIn({ prompt, use: 'again' }).map(({ id }) => id);

describe('a prompt that is fine gets no untrue warning', () => {
  it.each([
    [
      'You are a geography teacher.\nQuestion: What is the capital of France?',
      'task',
    ],
    ["You are my assistant.\nWrite an email: tell Sam I'm ill.", 'task'],
    ['# Translate to Dutch\n\nKeep the names as they are.\n\n{{text}}', 'task'],
    [
      'Explain the topic to new colleagues. No bullets.\nNote: write in paragraphs.',
      'onlyNot',
    ],
    [
      'Classify the review. Answer with one word.\n\nExamples:\nGreat phone -> positive\nBroke in a week -> negative\n\n{{review}}',
      'example',
    ],
    [
      'Classify the review. Answer with one word.\n\nExamples:\n- Positive\n- Negative\n\n{{review}}',
      'example',
    ],
    [
      'Write an article for new customers in 200 words. The title has at most 10 words.',
      'clash',
    ],
    ['Rewrite my casual notes as a formal email.\n\n{{notes}}', 'clash'],
    ['Rewrite a casual message as a formal email.\n\n{{message}}', 'clash'],
    [
      'Return only JSON with label and reason. In reason, explain your choice.',
      'clash',
    ],
    [
      'Write a blog post about remote work in 500 words. In this article, focus on what managers can do.',
      'absent',
    ],
    [
      'Explain this code.\n\n```\nlogin = { password: string, name: string }\n```',
      'private',
    ],
    [
      'Explain this code.\n\n```\npassword: process.env.DB_PASSWORD\n```',
      'private',
    ],
    [
      'Write a summary of the report for our suppliers.\n\n{{report}}',
      'reader',
    ],
    ['Write a summary of the report for Anna.\n\n{{report}}', 'reader'],
    [
      'Check this text for spelling mistakes and correct them.\n\n{{text}}',
      'unsure',
    ],
  ])('%j', (prompt, untrue) => {
    expect(ids(prompt)).not.toContain(untrue);
  });

  it('still finds the same things where they are true', () => {
    expect(
      ids(
        'Classify the review. Answer with one word.\n\nExample:\nIt is a good phone.\n\n{{review}}',
      ),
    ).toContain('example');
    expect(
      ids('Write a formal email to our customers. Keep it casual.'),
    ).toContain('clash');
    expect(ids('Write a summary of the report.\n\n{{report}}')).toContain(
      'reader',
    );
    expect(
      ids('Write a summary for January of the report.\n\n{{report}}'),
    ).toContain('reader');
    expect(ids('Explain this.\n\npassword: hunter22')).toContain('private');
  });
});

it('reads a name with signs of a pattern in it', () => {
  const prompt =
    'Write unit tests for the code below.\n\n[paste your C++ code here]';
  expect(ids(prompt)).toEqual([]);
  expect(
    ids('Write tests.\n\n## C++ code\n\nint a;\n\nThen write a guide.'),
  ).toBeInstanceOf(Array);
});

it('reads a heading that asks for something as an instruction', () => {
  const prompt = '# Translate to Dutch\n\n{{text}}';
  expect(cut(prompt)[0]).toMatchObject({ kind: 'instructions', from: 0 });
});

it('knows an English request in front of a text in another language', () => {
  expect(
    isEnglish(
      'Translate to English: Ich habe das nicht verstanden und es ist zu spät',
    ),
  ).toBe(true);
  expect(
    isEnglish('Schreib bitte eine Antwort auf die Mail und nicht zu lang'),
  ).toBe(false);
});

it('puts words before a first line that names the text', () => {
  expect(
    addTo(
      'Write a summary of this report:\n\nSales went up in May.',
      'Write for the board.',
    ),
  ).toBe(
    'Write for the board.\nWrite a summary of this report:\n\nSales went up in May.',
  );
});

it('hides what is private in the prompt also in a reason and a title (AC-23)', () => {
  const prompt = 'Explain this error.\n\npassword: hunter22';
  const [found] = findingsIn({ prompt, use: 'once' }).filter(
    ({ id }) => id === 'private',
  );
  const { text } = wasFound({
    title: 'Login with hunter22',
    use: 'once',
    prompt,
    keeps: [
      {
        id: 'k1',
        finding: 'private',
        part: found.words,
        why: 'hunter22 is only a test login',
      },
    ],
  });
  expect(text).not.toContain('hunter22');
  expect(text).toContain('is only a test login');
});

it.each(['{{', '<<', '{{a ', '[paste ', '<a '])(
  'reads 20,000 characters after %j in no time',
  (sign) => {
    const prompt = `${sign}${'a b'.repeat(6600)}`;
    const start = performance.now();
    findingsIn({ prompt, use: 'again' });
    expect(performance.now() - start).toBeLessThan(500);
  },
);
