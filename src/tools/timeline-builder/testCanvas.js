// A canvas that writes down what is drawn on it, for the tests.
const short = (value) =>
  typeof value === 'number' ? Math.round(value * 100) / 100 : value;

export function recorder() {
  const calls = [];
  const context = new Proxy(
    {},
    {
      get: (own, name) =>
        name === 'measureText'
          ? (text) => ({
              width: text.length * 7,
              fontBoundingBoxAscent: 15,
              fontBoundingBoxDescent: 5,
            })
          : name in own
            ? own[name]
            : (...args) => {
                calls.push(`${name} ${JSON.stringify(args.flat().map(short))}`);
              },
      set(own, name, value) {
        if (own[name] !== value) calls.push(`${name} = ${short(value)}`);
        own[name] = value;
        return true;
      },
    },
  );
  return { calls, getContext: () => context };
}
