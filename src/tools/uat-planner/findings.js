// R8 and R10 in specs/uat-planner.md: who tests what.
import { isFilled, isSameText } from '../../lib/sheet/work.js';

// The same area can have more rows, and one tester who will use it is enough.
const hasUser = ({ area }, { areas }) =>
  areas.some((one) => one.link === 'user' && isSameText(one.area, area));

export const isBuilder = (area, plan) =>
  area.link === 'built' && !(isFilled(area.area) && hasUser(area, plan));
export const hasNoUser = (area, plan) =>
  area.link === 'other' && isFilled(area.area) && !hasUser(area, plan);

export function linesOf(plan, index) {
  const area = plan.areas[index];
  if (isBuilder(area, plan)) {
    const who = isFilled(area.who) ? area.who.trim() : 'The tester';
    return [`${who} helped build it. Who else can test it?`];
  }
  return hasNoUser(area, plan)
    ? ['No one who will use it at work is testing this.']
    : [];
}

// For the exports.
export const foundWords = (plan, area) => {
  if (isBuilder(area, plan)) return 'Helped build it';
  return hasNoUser(area, plan) ? 'No real user' : '';
};
