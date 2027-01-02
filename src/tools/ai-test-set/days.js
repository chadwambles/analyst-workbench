// A day that exists, as 2027-03-31.
export const isDay = (text) => {
  const day = text.trim();
  const time = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day) : NaN;
  return (
    !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === day
  );
};
// 2027-03-14 as 14 March 2027.
export const dayInWords = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
export const today = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
};
