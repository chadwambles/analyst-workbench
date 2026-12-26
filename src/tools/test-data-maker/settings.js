import { typedNumber } from '../../lib/typedNumber.js';

// Null for one that can't be used.
export const howMany = ({ rows }) => typedNumber(rows, { min: 1, max: 10_000 });
export const versionOf = ({ variant }) =>
  typedNumber(variant, { min: 1, max: 999_999 });
