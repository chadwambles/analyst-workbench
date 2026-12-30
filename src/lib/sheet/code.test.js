// A table that is a code block in Markdown, both ways.
import { describe, expect, test } from 'vitest';
import { fromCsv, fromText } from './in.js';
import { csvColumns, csvRows, toMarkdown } from './out.js';
import { recipes } from './testSheet.js';

const recipe = (texts, more) => ({
  ...{ id: 'a', title: 'Soup', cook: '', updatedAt: '' },
  steps: texts.map((text, index) => ({ id: `s${index}`, text, minutes: '' })),
  ...more,
});
const read = (text) => {
  const { found = [], problem, ...rest } = fromText(recipes, text);
  return {
    problem,
    leftOut: Boolean(rest.leftOut),
    found: found.map((one) => ({
      title: one.title,
      steps: one.value?.steps.map((row) => row.text),
      problem: one.problem || undefined,
    })),
  };
};
const good = (steps, title = 'Soup') => ({ title, steps, problem: undefined });

describe('out', () => {
  test('the rows are one block, and what is worked out is only in the CSV', () => {
    const item = recipe(['Cut', '  Boil'], { cook: 'Kim' });
    expect(toMarkdown(recipes, item)).toBe(
      '## Soup\n\n- **Cook:** Kim\n\n```cook\nCut\n  Boil\n```\n',
    );
    expect(csvColumns(recipes).map(({ key }) => key)).toContain('long');
    const [first] = csvRows(recipes, { recipes: [item] });
    expect(JSON.stringify(first)).toContain('very');
  });

  test('its fence is longer than any inside', () => {
    expect(toMarkdown(recipes, recipe(['a ``` b', '`````', '``']))).toContain(
      '\n``````cook\na ``` b\n`````\n``\n``````\n',
    );
    expect(toMarkdown(recipes, recipe(['`` b']))).toContain('\n```cook\n');
  });

  test('one with nothing in it says so in words of its own', () => {
    expect(toMarkdown(recipes, recipe([]))).toContain('Nothing to cook yet.');
    expect(toMarkdown(recipes, recipe([], { cook: 'Kim' }))).not.toContain(
      'Nothing to cook yet.',
    );
    expect(toMarkdown(recipes, recipe(['Cut']))).not.toContain('Nothing');
  });
});

// Import takes the spaces around every part away. A tool that needs those in front keeps
// them in a part of its own.
describe('in', () => {
  test.each([
    ['as it was written', '## Soup\n\n```cook\nCut\n  Boil\n```\n'],
    ['in other letters', '## Soup\n```  COOK \nCut\n  Boil\n  ```  '],
    ['without a language', '## Soup\n```\nCut\n  Boil\n```'],
    ['with other marks', '## Soup\n~~~cook\nCut\n  Boil\n~~~'],
    ['with a longer end', '## Soup\n```cook\nCut\n  Boil\n`````'],
    ['under one #', '# Soup\n```cook\nCut\n  Boil\n```'],
  ])('a block %s', (_, text) => {
    expect(read(text)).toEqual({
      ...{ problem: undefined, leftOut: false },
      found: [good(['Cut', 'Boil'])],
    });
  });

  test('a mark inside only ends the block when it is long enough, alone and the same', () => {
    const steps = ['```', '~~~~', '```` x', 'Boil'];
    expect(
      read(`## Soup\n\`\`\`\`cook\n${steps.join('\n')}\n\`\`\`\``).found,
    ).toEqual([good(steps)]);
  });

  test('an empty block is no step, and one empty line is one', () => {
    expect(read('## Soup\n```cook\n\n```').found).toEqual([good([''])]);
    expect(read('## Soup\n```cook\n\n\n```').found).toEqual([good(['', ''])]);
  });

  test('headings and tables inside a block are steps', () => {
    const steps = ['## Not a recipe', '| a | b |', '- **Cook:** x'];
    expect(
      read(`## Soup\n\`\`\`cook\n${steps.join('\n')}\n\`\`\``).found,
    ).toEqual([good(steps)]);
  });

  test('each recipe has its own block', () => {
    expect(
      read('## Soup\n```cook\nCut\n```\n\n## Tea\n```\nBoil\n```').found,
    ).toEqual([good(['Cut']), good(['Boil'], 'Tea')]);
  });

  test('two blocks in one recipe is a problem', () => {
    const [one] = read('## Soup\n```cook\nCut\n```\n```cook\nBoil\n```').found;
    expect(one.problem).toContain('There is more than one code block.');
  });

  test('a block around everything only loses its fences', () => {
    expect(read('```\n## Soup\n```cook\nCut\n```\n```').found).toEqual([
      good(['Cut']),
    ]);
  });

  test('with a longer block around recipes, only what is in it counts', () => {
    const inside = '````\n## Soup\n```cook\nCut\n```\n````';
    expect(read(inside)).toEqual({
      ...{ problem: undefined, leftOut: false, found: [good(['Cut'])] },
    });
    expect(read(`Here you are:\n${inside}\nEnjoy`)).toEqual({
      ...{ problem: undefined, leftOut: true, found: [good(['Cut'])] },
    });
    expect(
      read(`${inside}\n\n~~~~\n# Tea\n~~~cook\nBoil\n~~~\n~~~~`).found,
    ).toEqual([good(['Cut']), good(['Boil'], 'Tea')]);
  });

  test('the end of a long block with a word behind it starts no other one', () => {
    const steps = ['Cut ```', '# Boil'];
    const both = ['Soup', 'Tea'].map((title) =>
      toMarkdown(recipes, recipe(steps, { title })),
    );
    expect(both[0]).toContain('````cook');
    expect(read(both.join('\n')).found).toEqual([
      good(steps),
      good(steps, 'Tea'),
    ]);
  });

  test('a longer block without a recipe in it is no wrapper', () => {
    expect(read('## Soup\n````\nCut\n### b\n````').found).toEqual([
      good(['Cut', '### b']),
    ]);
  });

  test('text in front of the first heading is left out, and code too', () => {
    expect(read('Hello\n## Soup\n```cook\nCut\n```')).toMatchObject({
      ...{ leftOut: true, found: [good(['Cut'])] },
    });
    expect(
      read('```cook\nBoil\n```\n## Soup\n```cook\nCut\n```'),
    ).toMatchObject({ leftOut: true, found: [good(['Cut'])] });
  });

  test('a block that never ends is named, and nothing is added', () => {
    const open =
      "A code block isn't closed. Put ``` on a line of its own under the code. Nothing was added.";
    expect(read('## Soup\n```cook\nCut').problem).toBe(open);
    // The end is another mark, or a shorter one.
    expect(read('## Soup\n```cook\nCut\n~~~').problem).toBe(open);
    expect(read('## Soup\n````cook\nCut\n```').problem).toBe(open);
    // Without a heading there is nothing at all.
    expect(read('```cook\nCut').problem).toContain('No recipes were found.');
    expect(read('## Soup').problem).toContain('No recipes were found.');
  });

  test('what goes out comes back', () => {
    for (const steps of [
      [''],
      ['Cut', '', ''],
      ['```', '# x', 'y'],
      ['~~~~'],
    ]) {
      expect(read(toMarkdown(recipes, recipe(steps))).found).toEqual([
        good(steps),
      ]);
    }
  });
});

test('minutes are a whole number, or empty', () => {
  const minutes = (text) => {
    const [one] = fromCsv(
      recipes,
      `recipe,step,minutes\nSoup,Cut,"${text}"`,
    ).found;
    return one.problem || one.value.steps[0].minutes;
  };
  expect(minutes('12')).toBe('12');
  expect(minutes(' 7 ').trim()).toBe('7');
  expect(minutes('')).toBe('');
  for (const wrong of ['1.5', 'x1', '1x', '-2', '1 2']) {
    expect(minutes(wrong)).toContain(
      `"${wrong}" is not a whole number, and "Minutes" needs one.`,
    );
  }
});

describe('which block is the code', () => {
  test('one without a language only counts when the recipe has none yet', () => {
    // The fences are gone, so what was in it is text that belongs nowhere.
    expect(
      read('## Soup\n```cook\nCut\n```\n\n```\nnot a step\n```').found[0]
        .problem,
    ).toContain('not a step');
    expect(read('```\nBoil\n```\n## Soup\n```cook\nCut\n```').found).toEqual([
      good(['Cut']),
    ]);
  });

  test('one in another language is not the code', () => {
    const { found, problem } = read('## Soup\n```bash\nrm\n```');
    expect(found).toEqual([]);
    expect(problem).toContain('No recipes were found.');
  });

  test('one without a language around whole recipes only loses its fences', () => {
    const tea = '## Tea\n~~~cook\nBoil\n~~~';
    expect(
      read(
        `# All\n\`\`\`\nFirst\n## Soup\n~~~cook\nCut\n~~~\n${tea}\n\`\`\``,
      ).found.slice(-2),
    ).toEqual([good(['Cut']), good(['Boil'], 'Tea')]);
  });

  test('a mark inside a line is no fence', () => {
    const steps = ['x ```', 'y ~~~~'];
    expect(
      read(`## Soup\n\`\`\`cook\n${steps.join('\n')}\n\`\`\``).found,
    ).toEqual([good(steps)]);
    expect(read('x ````\n## Soup\n```cook\nCut\n```\n````').leftOut).toBe(true);
  });

  test('a longer block that never ends is no wrapper', () => {
    expect(read('````\n## Soup\n```cook\nCut\n```').found).toEqual([
      good(['Cut']),
    ]);
  });
});

test('a step that is too long is named by its number', () => {
  const [one] = read(
    `## Soup\n\`\`\`cook\nCut\n${'x'.repeat(51)}\n\`\`\``,
  ).found;
  expect(one.problem).toMatch(/^Step 2: /);
});
