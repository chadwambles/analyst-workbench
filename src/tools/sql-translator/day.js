const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

// "January 31, 2027", or null for a day that doesn't exist.
export function formatDay(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  const isReal = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isReal ? `${MONTHS[month - 1]} ${day}, ${year}` : null;
}
