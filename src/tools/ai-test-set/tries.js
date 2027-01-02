// R10 in specs/ai-test-set.md: what the tries of one question in one version come to.
import { isDay } from './days.js';

const count = (text) => Number(text) || 0;
export const triesOf = ({ right, partly, wrong }) =>
  count(right) + count(partly) + count(wrong);
// 'right' only when every try was. null without tries.
export function verdictOf(result) {
  const all = triesOf(result);
  const right = count(result.right);
  if (all === 0) return null;
  if (right === all) return 'right';
  return right > 0 ? 'sometimes' : 'notRight';
}

// R9. Only a real day counts as opened, so "-" in a file opens nothing.
export const isHidden = ({ closed, opened }) =>
  closed === 'yes' && !isDay(opened);
