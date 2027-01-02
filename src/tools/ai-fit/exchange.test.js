import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import samples from './sample.json';
import skill from './SKILL.md?raw';

const csvOf = (jobs) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { jobs, selectedId: null }));
const plain = (job) => ({ ...job, id: '', updatedAt: '' });
const jobOf = (parts) => ({
  ...createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z'),
  title: 'Mine',
  ...parts,
});
const [first] = samples.jobs;

test('every sample comes back from a CSV, one row for each', () => {
  const { found } = fromCsv(sheet, csvOf(samples.jobs));
  expect(found.map(({ value }) => plain(value))).toEqual(
    samples.jobs.map(plain),
  );
});

test('two jobs with the same title are two jobs, without a number too', () => {
  const { found } = fromCsv(
    sheet,
    'job,what goes in\nMine,Emails\nMine,Letters\n',
  );
  expect(found.map(({ value }) => value.goesIn)).toEqual(['Emails', 'Letters']);
});

describe('the lists in the Markdown', () => {
  const text = toMarkdown(sheet, first);
  test('they are there, under the job', () => {
    expect(text).toContain('- **Can you write the rule down?** Partly\n');
    expect(text).toContain(
      '\n\nNot known yet:\n- May this data go to an AI service? Ask before anybody tries it with real data.\n',
    );
  });
  test('the example of the skill is the same', () => {
    expect(skill).toContain(`\`\`\`\n${text}\`\`\``);
  });
  test.each([
    ['as they are', text],
    ['with a colon behind a question', text.replaceAll('?**', '?:**')],
    ['without the marks', text.replaceAll('**', '')],
    [
      'the heading in bold',
      text.replace('Not known yet:', '**Not known yet:**'),
    ],
    ['a line of a list changed', text.replace('Somebody sees', 'Nobody sees')],
  ])('import leaves them out, %s', (_, pasted) => {
    const { found, leftOut } = fromText(sheet, pasted);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toBeFalsy();
    expect(plain(found[0].value)).toEqual(plain(first));
    expect(leftOut).toBe(false);
  });
  test('a field under a list is still read', () => {
    const { found } = fromText(sheet, `${text}- **Notes:** One more\n`);
    expect(found[0].value.notes).toBe('One more');
  });
  test('a note under a list is named', () => {
    const { found } = fromText(sheet, `${text}\nAsk them on Monday.\n`);
    expect(found[0].problem).toContain('"Ask them on Monday."');
  });
  test('a job without answers has no lists', () => {
    expect(toMarkdown(sheet, jobOf({ goesIn: 'Emails' }))).toBe(
      '## Mine\n\n- **What goes in:** Emails\n',
    );
  });
});

test('another form of a day comes in as it is, and is named', () => {
  const { found } = fromCsv(sheet, 'job,look again on\nMine,30/6/2027\n');
  expect(found[0]).toMatchObject({
    detail:
      '0 of 8 answered. "30/6/2027" is not a date. Write it like 2027-06-30.',
    value: { again: '30/6/2027' },
  });
});

test('an answer that is no answer is refused', () => {
  const { found } = fromCsv(
    sheet,
    'job,can you write the rule down\nMine,perhaps\n',
  );
  expect(found[0].problem).toContain('perhaps');
});

test('every status is in the samples, and the first one is ready', () => {
  expect(sheet.status(first)).toBe('Ready');
  expect(new Set(samples.jobs.map(sheet.status)).size).toBe(7);
});

describe('what a manager reads in the copied text', () => {
  const text = (parts) => toMarkdown(sheet, { ...first, ...parts });
  test('the line about laws comes before the lists', () => {
    const about = text({ people: 'yes' });
    expect(about).toContain('Before you start:\n- Laws can apply');
    expect(about.indexOf('Before you start:')).toBeLessThan(
      about.indexOf('Speaks for AI:'),
    );
    expect(text({ people: 'no' })).not.toContain('Before you start:');
  });
  test('a list with nothing in it says so, and import leaves it out', () => {
    const none = text({
      rule: 'no',
      same: 'yes',
      noticed: 'no',
      cost: 'harm',
      tell: 'no',
      examples: 'no',
      people: 'yes',
    });
    expect(none).toContain('Speaks for AI:\n- The rule');
    const { found, leftOut } = fromText(sheet, text({ data: 'yes' }));
    expect(found[0].problem).toBeFalsy();
    expect(leftOut).toBe(false);
    expect(text({ data: 'yes' })).toContain(
      "Not known yet:\n- There is nothing that you said you don't know.",
    );
  });
});

test('an answer with a full stop, as an agent can write it', () => {
  const { found } = fromText(
    sheet,
    toMarkdown(sheet, first).replace(/(written|write).*\?\*\* Partly/, '$&.'),
  );
  expect(found[0].value.rule).toBe('partly');
});
