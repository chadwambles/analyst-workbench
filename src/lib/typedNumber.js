// A number that somebody typed, or null when it isn't one from min to max. A comma
// is only allowed between groups of three digits. decimals: how many digits there
// may be after the point.
const SHAPE = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/;

export function typedNumber(text, { min, max, decimals = 0 }) {
  const [typed, , after = ''] = text.trim().match(SHAPE) ?? [];
  if (typed === undefined || after.length > decimals) return null;
  const number = Number(typed.replaceAll(',', ''));
  return number >= min && number <= max ? number : null;
}
