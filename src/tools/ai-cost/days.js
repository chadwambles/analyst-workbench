// The day of a price. R8.
export const TOO_OLD = 90;
const timeOf = (day) => {
  const typed = day.trim();
  const time = /^\d{4}-\d{2}-\d{2}$/.test(typed) ? Date.parse(typed) : NaN;
  return !Number.isNaN(time) &&
    new Date(time).toISOString().slice(0, 10) === typed
    ? time
    : null;
};
export const isDay = (day) => timeOf(day) !== null;
export const daysBetween = (day, today) =>
  Math.round((timeOf(today) - timeOf(day)) / 86400000);
export const dayOfToday = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
};
// 2027-01-02 as "2 January", with the year when that isn't this one.
export const dayInWords = (day, today) =>
  new Date(timeOf(day)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    ...(day.trim().slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
    timeZone: 'UTC',
  });
