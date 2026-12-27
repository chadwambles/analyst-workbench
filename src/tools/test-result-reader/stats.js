// R8, R9 and R11 in specs/test-result-reader.md: the difference between two groups,
// its 95 percent range, and whether the groups are the size they should be.

const Z = 1.959964;

// The 95 percent range of Wilson for one share, as parts of 1.
function wilson(count, people) {
  const share = count / people;
  const middle = share + (Z * Z) / (2 * people);
  const reach =
    Z *
    Math.sqrt((share * (1 - share)) / people + (Z * Z) / (4 * people * people));
  const all = 1 + (Z * Z) / people;
  return {
    share,
    low: count === 0 ? 0 : (middle - reach) / all,
    high: count === people ? 1 : (middle + reach) / all,
  };
}

// { old, new, difference, from, to }, not rounded: the shares in percent, and the
// rest in points. The range is the one of Newcombe (1998, method 10).
export function differenceOf(oldCount, oldPeople, newCount, newPeople) {
  const [one, two] = [wilson(oldCount, oldPeople), wilson(newCount, newPeople)];
  const difference = two.share - one.share;
  const from =
    difference - Math.hypot(two.share - two.low, one.high - one.share);
  const to = difference + Math.hypot(two.high - two.share, one.share - one.low);
  // As whole numbers first, so that the same shares give exactly 0.
  const isSame = oldCount * newPeople === newCount * oldPeople;
  return {
    old: one.share * 100,
    new: two.share * 100,
    difference: isSame ? 0 : difference * 100,
    from: from * 100,
    to: to * 100,
  };
}

const MOST_DIGITS = 6;

export const whole = (number) =>
  number.toLocaleString('en-US', { maximumFractionDigits: 0 });

// The same five as text, all with as many digits as it takes to not say 0, or 100
// percent, for something that isn't. The two ends of a range that differ don't look
// the same either. line: the smallest difference that matters, or null. No end is
// on the other side of it once it is rounded.
export function rounded(result, line = null) {
  const says = (value, digits) => Number(value.toFixed(digits));
  const isOnItsSide = (value, digits) =>
    line === null ||
    Math.sign(Math.abs(says(value, digits)) - line) ===
      Math.sign(Math.abs(value) - line);
  const isHonest = (digits) =>
    says(result.from, digits) !== says(result.to, digits) &&
    isOnItsSide(result.from, digits) &&
    isOnItsSide(result.to, digits) &&
    Object.entries(result).every(
      ([part, value]) =>
        (value === 0 || says(value, digits) !== 0) &&
        (!['old', 'new'].includes(part) ||
          value === 100 ||
          says(value, digits) !== 100),
    );
  let digits = 1;
  while (digits < MOST_DIGITS && !isHonest(digits)) digits += 1;
  return Object.fromEntries(
    // Adding 0 makes -0 into 0.
    Object.entries(result).map(([part, value]) => [
      part,
      (says(value, digits) + 0).toLocaleString('en-US', {
        maximumFractionDigits: MOST_DIGITS,
      }),
    ]),
  );
}

// How many people should have been in each group.
export function expectedSizes(oldPeople, newPeople, split) {
  const all = oldPeople + newPeople;
  return { old: (all * (100 - split)) / 100, new: (all * split) / 100 };
}

// 1 of 1,000 tests has a larger one by chance.
const LINE = 10.828;
export function isRightSize(oldPeople, newPeople, split) {
  const expected = expectedSizes(oldPeople, newPeople, split);
  const part = (people, wanted) => (people - wanted) ** 2 / wanted;
  return part(oldPeople, expected.old) + part(newPeople, expected.new) <= LINE;
}
