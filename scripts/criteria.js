// The acceptance criteria of a spec, for the test that looks for their browser tests
// and for the milestone report.

// A heading such as "### Import (step 2.13)" holds criteria that wait for a
// browser test until PLAN.md ticks that step.
function isWaiting(heading, plan) {
  const step = heading.match(/\(step ([\d.]+)\)$/)?.[1];
  if (!step) return false;
  const row = plan
    .split('\n')
    .find((line) => new RegExp(`^\\| ${step.replace('.', '\\.')} `).test(line));
  if (!row) throw new Error(`PLAN.md has no step ${step}`);
  return !row.includes('✅');
}

// [{ number, waiting }]. spec and plan are the text of the files.
export const criteriaIn = (spec, plan) =>
  spec.split(/^(?=#+ )/m).flatMap((section) => {
    const waiting = isWaiting(section.split('\n')[0].trim(), plan);
    return [...section.matchAll(/^- \*\*(AC-\d+)/gm)].map(([, number]) => ({
      number,
      waiting,
    }));
  });
