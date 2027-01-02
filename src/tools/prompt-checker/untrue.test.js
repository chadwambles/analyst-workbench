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

// What ai-checker found on new prompts, after the code was finished.
describe('what is there is not called missing', () => {
  const idsOf = (prompt, use) =>
    findingsIn({ prompt, use }).map(({ id }) => id);

  it.each(['<manual>', 'the <manual> tags', '`<manual>`'])(
    'reads the instructions after %s in a sentence',
    (name) => {
      const prompt = `Answer the question with the text in ${name}. At most 3 sentences. If the manual doesn't say it, write "Not in the manual".\n\n<question>\n{{question}}\n</question>\n\n<manual>\n{{manual}}\n</manual>`;
      expect(idsOf(prompt, 'again')).toEqual([]);
    },
  );

  it.each([
    'whats the capital of australia',
    'whos responsible for the backlog in scrum',
    'diff between WHERE and HAVING',
    'excel formula to split first and last name',
    'regex for a dutch postcode',
    'vlookup returns #N/A but the value is there',
    'Is this sentence right: "Me and Sam went home."',
    'Change the letter into a chat message of at most 50 words.',
  ])('hears the request in %j', (prompt) => {
    expect(idsOf(prompt, 'once')).not.toContain('task');
  });
  it.each([
    'You are a friendly lawyer at a bank.',
    'you are a friendly lawyer',
    'The delivery came on Tuesday, but two pallets were missing.',
  ])('still misses a task in %j', (prompt) => {
    expect(idsOf(prompt, 'once')).toContain('task');
  });

  it.each([
    'Is this email too direct? "Send me the numbers today." Answer yes or no and give a softer version.',
    "Does this contract clause mean I can leave after one month? 'Either party may end this agreement with 30 days written notice.'",
    'In this report I want to show our managers why churn went up. Make an outline with 5 parts.',
  ])('finds the text of %j', (prompt) => {
    expect(idsOf(prompt, 'once')).not.toContain('absent');
  });
  it('still misses a text when only an answer stands between quotes', () => {
    const prompt =
      'Summarize this report in 3 bullets. If the date is missing, write "Not in the report".';
    expect(idsOf(prompt, 'again')).toContain('absent');
  });

  it.each([
    'No date? Reply NONE.',
    'An empty list is fine.',
    "Fields that the letter doesn't mention stay blank.",
    "Questions the letter doesn't answer go to HR.",
  ])('knows what to do with %j', (line) => {
    const prompt = `Extract the dates from the letter as a list. ${line}\n\n<letter>\n{{letter}}\n</letter>`;
    expect(idsOf(prompt, 'again')).not.toContain('unsure');
  });

  it.each([
    'for 12 year olds',
    'so a first-year nursing student can follow it',
    'so that a 12 year old can understand it',
    'for a screen reader',
    'at reading level B1',
    'that I can use to study for my exam',
  ])('knows who reads a text %s', (reader) => {
    const prompt = `Rewrite the text ${reader}. At most 200 words.\n\n<text>\n{{text}}\n</text>`;
    expect(idsOf(prompt, 'again')).not.toContain('reader');
  });

  it.each([
    'Extract the date as YYYY-MM-DD from the text. No explanation, no markdown. If there is no date, write "none".',
    'Translate the text to French. No markdown.',
  ])('needs no other form in %j', (line) => {
    const prompt = `${line}\n\n<text>\n{{text}}\n</text>`;
    expect(idsOf(prompt, 'again')).not.toContain('onlyNot');
  });
});

it('sees a rule that an example breaks after "Email:" and "Answer:"', () => {
  const rule =
    'Sort the email below into one of these groups: billing, delivery, other.\nAnswer with at most 3 words. If none fits, choose other.';
  const example =
    'Email: My lamp came with a crack in it.\nAnswer: delivery, because it arrived damaged';
  const end = 'Email:\n{{email}}';
  for (const prompt of [
    `${rule}\n\nExample:\n${example}\n\n${end}`,
    `${rule}\n\n<example>\n${example}\n</example>\n\n${end}`,
  ]) {
    const found = findingsIn({ prompt, use: 'again' });
    expect(found.map(({ id }) => id)).toEqual(['example']);
    expect(found[0].words).toBe('delivery, because it arrived damaged');
  }
});

it('gives no tag for a picture that goes along with the prompt', () => {
  const addOf = (prompt) => findingsIn({ prompt, use: 'once' })[0].add;
  expect(addOf('Describe the attached image in 3 sentences.')).toBe('');
  expect(addOf('Summarize the attached report in 3 bullets.')).toContain(
    '<report>',
  );
});

it.each([
  'Write a reply of 60 words to a customer whose order 4000123412341234 is late.',
  'Write 50 words for our contact page. Visitors can mail servicedesk@brightfen.net.',
])('finds nothing private in %j', (prompt) => {
  expect(findingsIn({ prompt, use: 'once' }).map(({ id }) => id)).not.toContain(
    'private',
  );
});
it('still finds a card number by itself', () => {
  const [found] = findingsIn({
    prompt: 'Why is card 4000123412341234 refused?',
    use: 'once',
  });
  expect(found.words).toBe('4000123412341234');
});
