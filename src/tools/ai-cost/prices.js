// Which prices count, and what is wrong with them. R1 and R8.
import { isFilled } from '../../lib/sheet/work.js';
import { isOverZero, readNumber } from './guesses.js';

export const isCacheUsed = (item) =>
  item.pay === 'tokens' && isOverZero(item, 'cached');
// The prices that count. An empty price to write to the cache is the price in.
export function pricesOf(item) {
  if (item.pay === 'person') return ['pricePerson'];
  if (item.pay !== 'tokens') return [];
  return [
    'priceIn',
    'priceOut',
    ...(isCacheUsed(item) ? ['priceCached'] : []),
    ...(isCacheUsed(item) && isFilled(item.priceWrite) ? ['priceWrite'] : []),
  ];
}
// What a million tokens cost that aren't read from the cache.
export const priceOfNew = (item) =>
  readNumber(
    isCacheUsed(item) && isFilled(item.priceWrite)
      ? item.priceWrite
      : item.priceIn,
  );
// What the price from the cache is higher than: 'priceIn', 'priceWrite' or null.
export function cacheAbove(item) {
  if (!isCacheUsed(item)) return null;
  const cached = readNumber(item.priceCached);
  // While one of them isn't a number, there is nothing to compare.
  if (readNumber(item.priceIn) === null || priceOfNew(item) === null)
    return null;
  if (cached > readNumber(item.priceIn)) return 'priceIn';
  return cached > priceOfNew(item) ? 'priceWrite' : null;
}
