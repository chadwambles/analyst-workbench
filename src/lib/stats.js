// How unsure a share is, and the difference between two shares. For the test result reader
// and the AI test set builder.
const Z = 1.959964;

// The 95 percent range of Wilson for one share, as [from, to], in parts of 1.
export function wilson(count, all) {
  const share = count / all;
  const middle = share + (Z * Z) / (2 * all);
  const reach =
    Z * Math.sqrt((share * (1 - share)) / all + (Z * Z) / (4 * all * all));
  const under = 1 + (Z * Z) / all;
  return [
    count === 0 ? 0 : (middle - reach) / under,
    count === all ? 1 : (middle + reach) / under,
  ];
}

// How likely it is that changes fall at least this far to one side when nothing really
// changed: the exact test of McNemar, both sides. one and other: how many went each way.
export function chanceOf(one, other) {
  const all = one + other;
  let way = 1 / 2 ** all;
  let sum = 0;
  for (let count = 0; count <= Math.min(one, other); count += 1) {
    sum += way;
    way = (way * (all - count)) / (count + 1);
  }
  return Math.min(1, 2 * sum);
}

// The 95 percent range of new less old, for the same things asked twice: Newcombe (1998),
// paired data, method 10. both: how many are right in both, and so on.
export function pairedRange({ both, onlyOld, onlyNew, neither }) {
  const all = both + onlyOld + onlyNew + neither;
  const old = (both + onlyOld) / all;
  const now = (both + onlyNew) / all;
  const [oldFrom, oldTo] = wilson(both + onlyOld, all);
  const [nowFrom, nowTo] = wilson(both + onlyNew, all);
  const root = Math.sqrt(
    (both + onlyOld) *
      (onlyNew + neither) *
      (both + onlyNew) *
      (onlyOld + neither),
  );
  const over = both * neither - onlyOld * onlyNew;
  const less = over > 0 ? Math.max(0, over - all / 2) : over;
  const linked = root === 0 ? 0 : less / root;
  const reach = (one, other) =>
    Math.sqrt(one ** 2 - 2 * linked * one * other + other ** 2);
  return [
    now - old - reach(now - nowFrom, oldTo - old),
    now - old + reach(nowTo - now, old - oldFrom),
  ];
}
