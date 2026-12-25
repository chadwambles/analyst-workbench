// R8 and R10 in specs/uat-planner.md: who tests what.
import { isFilled, isSameText } from '../../lib/sheet/work.js';

export const isBuilder = ({ link }) => link === 'built';

// Tested by someone else only. The same area can have more rows.
export const hasNoUser = (area, { areas }) =>
  area.link === 'other' &&
  isFilled(area.area) &&
  !areas.some((one) => one.link === 'user' && isSameText(one.area, area.area));

export function linesOf(plan, index) {
  const area = plan.areas[index];
  if (isBuilder(area)) {
    const who = isFilled(area.who) ? area.who.trim() : 'The tester';
    return [`${who} helped build it. Who else can test it?`];
  }
  return hasNoUser(area, plan)
    ? ['No one who will use it at work tests this.']
    : [];
}

// For the exports.
export const foundWords = (plan, area) => {
  if (isBuilder(area)) return 'Helped build it';
  return hasNoUser(area, plan) ? 'No real user' : '';
};
