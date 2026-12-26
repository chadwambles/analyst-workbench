// R13 in specs/data-lineage.md: everything that is behind each report.
import { isFilled, plain } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { flowOf, hasOwner, isReport } from './flow.js';

function pointOf(map, index) {
  const { name, does, who, way } = map.steps[index];
  const from = flowOf(map).sources[index].map((source) =>
    source.step === undefined
      ? source.name
      : map.steps[source.step].name.trim(),
  );
  return [
    withEnd(name, '.'),
    isFilled(does) && withEnd(does, '.'),
    from.length > 0 &&
      `Gets its numbers from: ${withEnd(from.join(', '), '.')}`,
    hasOwner({ who }) && `Owner: ${withEnd(who, '.')}`,
    way === 'hand' && 'Updated by hand.',
  ]
    .filter(Boolean)
    .join(' ');
}

// The report first, and then what is nearest to it.
function pointsOf(map, report) {
  const { sources } = flowOf(map);
  const points = [];
  const seen = new Set([report]);
  const steps = [{ step: report }];
  // The list grows while it is read.
  for (const { step, name } of steps) {
    if (step === undefined) {
      points.push(`${withEnd(name, '.')} Not in the table.`);
      continue;
    }
    points.push(pointOf(map, step));
    for (const source of sources[step]) {
      const key = source.step ?? plain(source.name);
      if (source.isUnknown || seen.has(key)) continue;
      seen.add(key);
      steps.push(source);
    }
  }
  return points;
}

// See TextResult. Null while no report has a name.
export function behindOf(map) {
  const reports = [...map.steps.keys()].filter(
    (at) => isReport(map.steps[at]) && isFilled(map.steps[at].name),
  );
  if (reports.length === 0) return null;
  return {
    title: map.title,
    parts: reports.map((at) => ({
      heading: map.steps[at].name.trim(),
      items: pointsOf(map, at),
    })),
  };
}

const copied = (toText) => (map) => {
  const result = behindOf(map);
  return result ? toText(result) : '';
};
export const behindText = copied(toMarkdownResult);
export const behindPlain = copied(toPlainResult);
