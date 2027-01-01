// The findings as the list on the page has them. R10 to R12 in specs/workbook-checker.md.
import { KINDS } from './find.js';
import { isOpen } from './logic.js';
import { listed } from './say.js';

const ORDER = Object.keys(KINDS);
export const isAnswered = ({ answer, why }) =>
  answer === 'fix' || (answer === 'fine' && why.trim() !== '');
export const shownOf = ({ findings }) =>
  findings.filter(({ gone }) => gone !== 'gone');

// [{ id, kind, isNew, findings }]: the new ones first, and then by kind.
export function groupsOf(all, { kind, sheet }) {
  const groups = new Map();
  for (const one of all) {
    if (kind !== '' && one.kind !== kind) continue;
    if (sheet !== '' && one.sheet !== sheet) continue;
    const isNew = one.gone === 'new';
    const id = `${isNew ? 'new ' : ''}${one.kind}`;
    if (!groups.has(id))
      groups.set(id, { id, kind: one.kind, isNew, findings: [] });
    groups.get(id).findings.push(one);
  }
  return [...groups.values()].toSorted(
    (one, two) =>
      Number(two.isNew) - Number(one.isNew) ||
      ORDER.indexOf(one.kind) - ORDER.indexOf(two.kind),
  );
}
export const inOrder = (all, filter) =>
  groupsOf(all, filter).flatMap(({ findings }) => findings);
// The one to open first: without an answer, else without a reason, else the first.
export const firstIn = (findings) =>
  findings.find(isOpen) ??
  findings.find((one) => !isAnswered(one)) ??
  findings[0];
// The next one without an answer, from this one on and then from the top.
export function nextIn(findings, id, isTaken = () => false) {
  const at = findings.findIndex((one) => one.id === id);
  return [
    ...findings.slice(at + 1),
    ...findings.slice(0, Math.max(at, 0)),
  ].find((one) => isOpen(one) && !isTaken(one));
}

// "text 214, fixed 3" as { text: 214, fixed: 3 }.
export const leftOutOf = ({ more }) =>
  Object.fromEntries(
    more
      .split(', ')
      .map((one) => one.split(' '))
      .filter(([kind, count]) => kind in KINDS && Number(count) > 0)
      .map(([kind, count]) => [kind, Number(count)]),
  );

// After a newer version, or null.
export function countsOf({ findings }) {
  const count = (gone) => findings.filter((one) => one.gone === gone).length;
  const [isNew, gone, lost] = ['new', 'gone', 'lost'].map(count);
  if (isNew + gone + lost === 0) return null;
  const words = [`${isNew} new`, `${gone} gone`];
  if (lost > 0) words.push(`${lost} not found again`);
  return `Since the version before: ${listed(words)}.`;
}
