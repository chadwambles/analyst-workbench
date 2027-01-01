// The formula in the detail of a finding, with "=" in front, or ''. R12 and "What was
// found" in specs/workbook-checker.md.
export function formulaIn({ kind, detail }) {
  if (kind === 'differs') return detail.split(', in place of =')[0];
  if (kind === 'total')
    return detail.replace(/, without (?:rows?|columns?) .*$/, '');
  if (kind === 'typed') return detail;
  const at = detail.indexOf(' in =');
  return ['error', 'fixed', 'volatile'].includes(kind) && at !== -1
    ? detail.slice(at + 4)
    : '';
}
